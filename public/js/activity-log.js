// Activity Log (Data → Activity Log, Director only): every save, edit and delete made in the app and every
// sign-in, newest first, with who really did it and which account was in use. Nothing here can be changed.
(function(){
    const list=document.getElementById('activity-log-list');
    const more=document.getElementById('activity-log-more');
    const person=document.getElementById('activity-log-person');
    const type=document.getElementById('activity-log-type');
    const from=document.getElementById('activity-log-from');
    const to=document.getElementById('activity-log-to');
    if(!list)return;
    let offset=0,loading=0;
    const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;};

    // Keeps the chosen filter while refreshing the list of people or record types.
    function fillSelect(select,firstLabel,options){
        const chosen=select.value;
        select.replaceChildren(new Option(firstLabel,''),...options.map(([value,label])=>new Option(label,value)));
        if([...select.options].some(option=>option.value===chosen))select.value=chosen;
    }

    const amount=(value,item)=>formatNumber(Number(value)||0)+' '+(typeof inventoryUnit==='function'?inventoryUnit(item):'kg');
    // Says what one saved version of the change did, in the same words as the form.
    function describe(values,item){
        const received=Number(values.received)||0,issued=Number(values.issued)||0;
        let change;
        if(received>0&&issued>0){const net=received-issued;change='Received '+amount(received,item)+' and issued '+amount(issued,item)+' (net '+(net>=0?'+':'−')+amount(Math.abs(net),item)+')';}
        else change=(received>0?'Add ':'Remove ')+amount(received||issued,item);
        const parts=[change,item||'Unknown item'];
        if(values.daily_usage)parts.push('Daily usage');else parts.push(values.adjustment_reason||'No reason');
        parts.push('dated '+formatDate(values.count_date));
        return parts.join(' · ');
    }
    function entry(row){
        const item=el('article',undefined,'activity-log-item');
        const when=new Date(row.occurred_at);
        const head=el('div',undefined,'activity-log-head');
        head.append(el('strong',row.action,'activity-log-action'),
            el('span',when.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})+', '+when.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}),'activity-log-when'));
        const who=el('p',undefined,'activity-log-who');
        who.append(el('span',row.username||'Unknown person','activity-log-person'));
        // Done by the Director while using another account through Switch Account.
        if(row.acting_user_id&&row.acting_user_id!==row.user_id)who.append(el('span','using '+(row.acting_username||'another')+'’s account','activity-log-switched'));
        const record=el('p',row.record_type+(row.record_id?' #'+row.record_id:''),'activity-log-record');
        item.append(head,who,record);
        // The linked record's own figures, as they stand now.
        if(row.production_weight_change) {
            const labels={kernel_used:'Kernel issued',pko_produced:'PKO received',pkc_produced:'PKC received',sludge_produced:'Sludge received'};
            for(const [key,label] of Object.entries(labels)) {
                const weights=row.production_weight_change[key];
                if(!weights||(!weights.before&&!weights.after))continue;
                item.append(el('p',label+' · Before: '+formatNumber(weights.before)+' kg · After: '+formatNumber(weights.after)+' kg'));
            }
        } else if(row.detail)item.append(el('p','Record now · '+row.detail,'activity-log-record'));
        if(row.effective_date)item.append(el('p','Record date · '+formatDate(row.effective_date),'activity-log-record'));
        else if(row.linked_date)item.append(el('p','Linked record date · '+formatDate(row.linked_date),'activity-log-record'));
        if(row.request_id)item.append(el('p',row.request_type+' authorisation #'+row.request_id,'activity-log-record'));
        if(row.before_values)item.append(el('p','Before · '+describe(row.before_values,row.before_item)));
        if(row.after_values)item.append(el('p','After · '+describe(row.after_values,row.after_item)));
        if(row.backfilled)item.append(el('small','Reconstructed from the saved stock entry. Earlier edits were not recorded.'));
        return item;
    }

    async function load(reset){
        const request=++loading;
        if(reset){offset=0;list.textContent='Loading the activity log…';more.hidden=true;}
        const query=new URLSearchParams({offset:String(offset)});
        if(person.value)query.set('user',person.value);
        if(type.value)query.set('type',type.value);
        if(from.value)query.set('from',from.value);
        if(to.value)query.set('to',to.value);
        try{
            const response=await fetch('/api/activity-log?'+query);const result=await response.json();
            if(!response.ok)throw Error(result.err||'Could not load the activity log.');
            if(request!==loading)return;
            if(result.people)fillSelect(person,'Everyone',result.people.map(row=>[String(row.user_id),row.username]));
            if(result.types)fillSelect(type,'All types',result.types.map(name=>[name,name]));
            if(reset)list.replaceChildren();
            list.append(...result.rows.map(entry));
            if(!list.children.length)list.append(el('p','Nothing recorded for these filters.','activity-log-empty'));
            offset+=result.rows.length;more.hidden=!result.more;
        }catch(error){if(request===loading){list.textContent=error.message;more.hidden=true;}}
    }

    window.loadActivityLog=()=>load(true);
    for(const filter of [person,type,from,to])filter.addEventListener('change',()=>{
        if(from.value&&to.value&&from.value>to.value)to.value=from.value;
        load(true);
    });
    more.addEventListener('click',()=>load(false));
})();
