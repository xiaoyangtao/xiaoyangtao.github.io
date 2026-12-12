window.onload = ()=>{
    let allPubs = data.publications || [];
    let allWorks = data.works || [];

    // the footer year follows the newest entry the owner actually published,
    // not the visitor's clock: adding a 2027 paper is what moves it forward.
    // the literal year in the markup is only a no-JS fallback.
    let years = allPubs.concat(allWorks)
        .map(item=>Number(item.year))
        .filter(y=>Number.isFinite(y));
    let footerYear = document.getElementById('footer-year');
    if(footerYear && years.length) footerYear.textContent = Math.max.apply(null, years);

    // Each panel owns its own filter bar; the filter rules are shared.
    //   base  - asset folder for thumbnails, PDFs and posters
    //   badge - false hides the venue abbreviation (e.g. "CHI EA")
    let panels = [
        {panel: document.getElementById('panel-pubs'), list: allPubs, out: document.getElementById('pubs'), nav: document.getElementById('years-pubs'), base: 'assets/pubs/', badge: true},
        {panel: document.getElementById('panel-works'), list: allWorks, out: document.getElementById('works'), nav: document.getElementById('years-works'), base: 'assets/works/', badge: false}
    ];

    panels.forEach(cfg=>{
        if(!cfg.panel || !cfg.out) return;
        let selected = cfg.panel.querySelector('.chip.selected');
        renderList(filterList(cfg.list, selected ? selected.dataset.cond : ''), cfg.out, cfg);
        setupFilter(cfg);
    });

    // chip conditions share a suffix: pub-featured and work-featured behave alike
    function filterList(list, cond){
        let kind = (cond||'').split('-').pop();
        switch(kind){
            case 'featured':
                return list.filter(item=>item.featured=='yes');
            case 'awards':
                return list.filter(item=>item.award);
            case 'journal':
                return list.filter(item=>(item.type||'').toLowerCase()=='journal');
            case 'conference':
                return list.filter(item=>(item.type||'').toLowerCase()=='conference');
            default:
                return list;
        }
    }

    function setupFilter(cfg){
        let chips = cfg.panel.querySelectorAll('.filter .chip');
        chips.forEach(chip=>chip.addEventListener('click', function(){
            if(this.classList.contains('selected')) return;
            let current = cfg.panel.querySelector('.chip.selected');
            if(current) current.classList.remove('selected');
            this.classList.add('selected');
            renderList(filterList(cfg.list, this.dataset.cond), cfg.out, cfg);

            // a filter rebuilds a shorter list: if its top has scrolled out of
            // view, or the whole list now fits on screen, bring the top back so
            // the reader starts at the first year again
            let box = cfg.out.getBoundingClientRect();
            if(box.top < 80 || box.bottom < window.innerHeight){
                window.scrollTo({top: box.top + window.pageYOffset - 100, behavior: 'smooth'});
            }
            // a short filtered list sits near the end of the page, where the
            // "reached the bottom" rule would light its last year: hold the
            // first year instead until the reader scrolls
            let first = cfg.nav && cfg.nav.querySelector('.year-link');
            if(first) cfg._pinned = first.dataset.year;
        }));

        // a resize can move the band, so let the rail re-read the list
        if(!window._yearResize){
            let pending = null;
            window._yearResize = ()=>{
                clearTimeout(pending);
                pending = setTimeout(()=>{
                    panels.forEach(p=>{ if(p._onScroll) p._onScroll(); });
                }, 120);
            };
            window.addEventListener('resize', window._yearResize);
        }
    }

    // shared renderer: Publications and Works use the same entry schema
    function renderList(list, container, cfg){
        cfg = cfg || {};
        let base = cfg.base || 'assets/pubs/';
        if(!container) return;

        if(!list.length){
            container.innerHTML = `<div class='empty-note'>Nothing in this category yet.</div>`;
            if(cfg.nav){
                cfg.nav.innerHTML = '';
                cfg.nav.classList.add('hidden');
                cfg.nav.style.height = '';
            }
            return;
        }

        container.innerHTML = '';
        let lastYear = null;
        let years = [];

        list.forEach(entry=>{
            let html = `<div class='pub'>
                    <div class='pub-teaser' style='background-image:url(${base}${entry.png});'></div>
                    <div class='pub-detail'>
                        <div class='pub-title'><strong>${entry.title}</strong></div>
                        <div class='pub-authors'>${(entry.authors||'').replace('Yang Shi', '<strong>Yang Shi</strong>')}</div>
                        <div class='pub-publisher'>
                            ${(cfg.badge!==false && entry.pubsub)?`<div class="badge badge-pill badge-hkust">${entry.pubsub}</div>`:''}
                            <div class="publisher-info"><p>${entry.publisher||''}</p></div>
                        </div>
                        ${entry.award?`<i class="fas pub-icon fa-${awardIcon(entry.award)}"></i><div class="pub-award">${entry.award}</div>`:''}
                        <div class='pub-materials'>${renderMaterials(entry.materials||{}, base)}</div>
                    </div>
                </div>`;

            let elem = document.createElement('div');
            // the heading is the anchor the year nav scrolls to
            elem.innerHTML = (entry.year!=lastYear ? `<div class='heading-year' data-year='${entry.year}'>${entry.year}</div>` : '') + html;
            if(entry.year!=lastYear) years.push(entry.year);
            lastYear = entry.year;
            elem.classList.add('pub-group');
            container.appendChild(elem);
        });

        buildYearNav(cfg, years);
    }

    // ---------- year navigation ----------
    // a bar of every year in the list: clicking one scrolls that heading to the
    // top of the viewport, and the year you are currently reading stays lit
    function buildYearNav(cfg, years){
        let nav = cfg.nav;
        if(!nav) return;
        nav.innerHTML = '';
        if(years.length < 2){ nav.classList.add('hidden'); return; }
        nav.classList.remove('hidden');

        years.forEach(year=>{
            let link = document.createElement('button');
            link.type = 'button';
            link.className = 'year-link';
            link.dataset.year = year;
            link.textContent = year;
            link.addEventListener('click', ()=>{
                setActiveYear(nav, year);
                scrollToYear(cfg, year);
                // a short list cannot lift every heading to the band, so the
                // clicked year stays lit while its heading remains on screen;
                // scrolling it away, or any manual scroll, releases the pin
                cfg._pinned = year;
            });
            nav.appendChild(link);
        });

        setActiveYear(nav, years[0]);
        watchYears(cfg, nav);
    }

    function setActiveYear(nav, year){
        let hit = null;
        nav.querySelectorAll('.year-link').forEach(link=>{
            let on = link.dataset.year === String(year);
            link.classList.toggle('active', on);
            link.setAttribute('aria-current', on ? 'true' : 'false');
            if(on) hit = link;
        });

        // the heading beside the lit year answers it: its rule thickens and
        // turns blue, tying the rail to the list
        let container = nav.nextElementSibling;
        if(container){
            container.querySelectorAll('.heading-year').forEach(head=>{
                head.classList.toggle('active', head.dataset.year === String(year));
            });
        }

        // on a short screen the rail scrolls: keep the lit year in sight
        if(hit && nav.scrollHeight > nav.clientHeight){
            let top = hit.offsetTop;
            let bottom = top + hit.offsetHeight;
            if(top < nav.scrollTop) nav.scrollTop = top - 6;
            else if(bottom > nav.scrollTop + nav.clientHeight) nav.scrollTop = bottom - nav.clientHeight + 6;
        }
        // and sideways when the rail has lain down at the top of the list
        if(hit && nav.scrollWidth > nav.clientWidth){
            let left = hit.offsetLeft;
            let right = left + hit.offsetWidth;
            if(left < nav.scrollLeft) nav.scrollLeft = left - 6;
            else if(right > nav.scrollLeft + nav.clientWidth) nav.scrollLeft = right - nav.clientWidth + 6;
        }
    }

    // bring the year's heading up level with its own entry on the rail. the
    // rail is pinned under the tabs while the page scrolls, so its offset
    // inside the rail plus the sticky top is where the heading has to land.
    // when the list runs out of page first, the heading simply stops lower
    function scrollToYear(cfg, year){
        let head = cfg.out.querySelector(`.heading-year[data-year='${year}']`);
        if(!head) return;
        let link = cfg.nav && cfg.nav.querySelector(`.year-link[data-year='${year}']`);
        // the rail lies down on narrow screens, so the heading just goes to
        // the band under the tabs
        let laid = window.matchMedia('(max-width: 768px)').matches;
        let target = 72 + (link && !laid ? link.offsetTop : 0);
        let top = head.getBoundingClientRect().top + window.pageYOffset - target;
        window.scrollTo({top: top, behavior: 'smooth'});
    }

    // the lit year follows what is on screen. two rules cover every case:
    //   - normally: the last heading whose top has passed the band
    //   - at the end of the list: its last year, because the page can no
    //     longer scroll further and the tail is what the reader sees
    function watchYears(cfg, nav){
        if(cfg._onScroll) window.removeEventListener('scroll', cfg._onScroll);

        // the band sits at the foot of the rail: the last heading that has
        // risen above it is the one being read. tying the line to the rail
        // keeps it right whether the rail is pinned or still below the fold
        let line = ()=> nav.getBoundingClientRect().bottom || 120;
        cfg._onScroll = ()=>{
            let heads = cfg.out.querySelectorAll('.heading-year');
            if(!heads.length) return;

            let last = heads[heads.length-1];
            // the list has reached its end when the page can scroll no further:
            // from then on the tail is what the reader sees, even if its
            // heading never reached the band
            let atEnd = window.innerHeight + window.pageYOffset >= document.documentElement.scrollHeight - 8;

            // a clicked year wins while its heading is on screen: a short list
            // cannot scroll its tail up to the band, and the click is a clear
            // request for that year even if the page ends up at its bottom.
            // any manual scroll releases the pin, handing control back
            if(cfg._pinned){
                let pinned = cfg.out.querySelector(`.heading-year[data-year='${cfg._pinned}']`);
                let box = pinned && pinned.getBoundingClientRect();
                if(box && box.top > -40 && box.top < window.innerHeight - 80){
                    setActiveYear(nav, cfg._pinned);
                    return;
                }
                // off screen right now: keep the pin through the scroll, then
                // give up only once the page has stopped moving
                clearTimeout(cfg._pinSettle);
                cfg._pinSettle = setTimeout(()=>{
                    let p = cfg.out.querySelector(`.heading-year[data-year='${cfg._pinned}']`);
                    let b = p && p.getBoundingClientRect();
                    if(!(b && b.top > -40 && b.top < window.innerHeight - 80)) cfg._pinned = null;
                    cfg._onScroll();
                }, 200);
                return;
            }

            let current = heads[0].dataset.year;
            if(atEnd){
                current = last.dataset.year;
            } else {
                let band = line();
                for(let i = 0; i < heads.length; i++){
                    if(heads[i].getBoundingClientRect().top <= band) current = heads[i].dataset.year;
                    else break;
                }
            }
            setActiveYear(nav, current);
        };

        window.addEventListener('scroll', cfg._onScroll, {passive: true});

        // a manual scroll hands control back to the list
        if(!cfg._release){
            cfg._release = ()=>{
                if(!cfg._pinned) return;
                cfg._pinned = null;
                // the wheel lands before the page has moved: re-read a frame later
                requestAnimationFrame(()=>{ if(cfg._onScroll) cfg._onScroll(); });
            };
            ['wheel','touchstart','keydown'].forEach(type=>{
                window.addEventListener(type, cfg._release, {passive: true});
            });
        }

        cfg._onScroll();
    }

    // a trophy marks a top honour (best paper, winner, champion, top-N),
    // everything else - honourable mentions, category selections - gets a medal
    function awardIcon(text){
        let top = /best\s*paper|winner|champion|grand\s*prize|top\s*\d|first\s+place|最佳|冠军|一等奖|特等奖/i;
        return top.test(text) ? 'trophy' : 'medal';
    }

    function renderMaterials(materials, base){
        base = base || 'assets/pubs/';
        // no whitespace between icon and label: the gap comes from CSS alone;
        // the whole item is the link, so the icon is clickable too
        let generate = (icon, link, label)=>`<a class='item' href='${link}' target='_blank' rel='noopener'><i class="${icon}"></i>${label}</a>`;
        // bare filenames resolve inside the panel's asset folder, full URLs pass through
        let link = value => /^https?:/.test(value) ? value : `${base}${value}`;

        // icons are all solid (fas) so weight and optical size stay uniform
        let items = [];
        if(materials.paper) items.push(generate('fas fa-file-alt', link(materials.paper), 'Paper'));
        if(materials.poster) items.push(generate('fas fa-file-image', link(materials.poster), 'Poster'));
        if(materials.news) items.push(generate('fas fa-satellite-dish', link(materials.news), 'News'));
        if(materials.video) items.push(generate('fas fa-film', materials.video, 'Video'));
        if(materials.demo) items.push(generate('fas fa-laptop-code', materials.demo, 'Demo'));
        if(materials.explorer) items.push(generate('fas fa-compass', materials.explorer, 'Explorer'));
        if(materials.presentation) items.push(generate('fas fa-chalkboard-teacher', materials.presentation, 'Presentation'));
        return items.join('|&nbsp;&nbsp;');
    }

    // tab switching between Publications and Works
    let tabs = document.querySelectorAll('.tabs .tab');
    tabs.forEach(tab=>{
        let activate = ()=>{
            tabs.forEach(t=>{
                t.classList.remove('active');
                t.setAttribute('aria-selected','false');
            });
            tab.classList.add('active');
            tab.setAttribute('aria-selected','true');
            document.querySelectorAll('.tab-panel').forEach(p=>p.classList.add('hidden'));
            let panel = document.getElementById('panel-'+tab.dataset.tab);
            if(panel) panel.classList.remove('hidden');

            // the newly shown panel has its own years: light the right one
            panels.forEach(p=>{
                if(p.panel && p.panel === panel && p._onScroll) p._onScroll();
            });

            // the page may still be parked past the end of the other panel:
            // bring the top of the one just opened into view
            if(panel){
                let top = panel.getBoundingClientRect().top;
                if(top < 0){
                    window.scrollTo({top: top + window.pageYOffset - 100, behavior: 'auto'});
                    panels.forEach(p=>{
                        if(p.panel === panel && p._onScroll) p._onScroll();
                    });
                }
            }
        };
        tab.addEventListener('click', activate);
        tab.addEventListener('keydown', e=>{
            if(e.key==='Enter' || e.key===' '){
                e.preventDefault();
                activate();
            }
        });
    });
}
