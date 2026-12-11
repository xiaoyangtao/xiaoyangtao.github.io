window.onload = ()=>{
    let allPubs = data.publications || [];
    let allWorks = data.works || [];

    // Each panel owns its own filter bar; the filter rules are shared.
    //   base  - asset folder for thumbnails, PDFs and posters
    //   badge - false hides the venue abbreviation (e.g. "CHI EA")
    let panels = [
        {panel: document.getElementById('panel-pubs'), list: allPubs, out: document.getElementById('pubs'), base: 'assets/pubs/', badge: true},
        {panel: document.getElementById('panel-works'), list: allWorks, out: document.getElementById('works'), base: 'assets/works/', badge: false}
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
        }));
    }

    // shared renderer: Publications and Works use the same entry schema
    function renderList(list, container, cfg){
        cfg = cfg || {};
        let base = cfg.base || 'assets/pubs/';
        if(!container) return;

        if(!list.length){
            container.innerHTML = `<div class='empty-note'>Nothing in this category yet.</div>`;
            return;
        }

        container.innerHTML = '';
        let lastYear = null;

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
            elem.innerHTML = (entry.year!=lastYear ? `<div class='heading-year'>${entry.year}</div>` : '') + html;
            lastYear = entry.year;
            elem.classList.add('pub-group');
            container.appendChild(elem);
        });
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
