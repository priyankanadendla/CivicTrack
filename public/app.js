const $=s=>document.querySelector(s);let view='dashboard',data={complaints:[],departments:[]},editing=null;
const meta={dashboard:['Dashboard','Track public issues and monitor resolution progress.'],complaints:['Complaints','Review, update and manage citizen-reported issues.'],departments:['Departments','View the teams responsible for public services.'],tracking:['Track a complaint','Check progress with your complaint reference and registered citizen name.'],reports:['Reports & operations','Review department workload, data quality and system readiness.']};
async function api(path,opts={}){let r=await fetch('/api'+path,{headers:{'Content-Type':'application/json'},...opts});if(!r.ok)throw Error((await r.json()).error||'Request failed');return r.json()}
function esc(v=''){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function toast(s){let t=$('#toast');t.textContent=s;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2300)}
async function load(){data=await api('/data');render()}
function render(){$('#title').textContent=meta[view][0];$('#subtitle').textContent=meta[view][1];$('#add').style.display=['dashboard','complaints'].includes(view)?'inline-block':'none';$('#add').textContent=view==='complaints'?'＋ New complaint':'＋ New complaint';document.querySelectorAll('.nav').forEach(b=>b.classList.toggle('active',b.dataset.view===view));view==='dashboard'?dashboard():view==='complaints'?complaintTable():view==='tracking'?trackingView():view==='reports'?reportsView():departmentView()}
async function dashboard(){
  const all=data.complaints;
  const total=all.length;
  const counts={
    submitted:all.filter(x=>x.status==='Submitted').length,
    progress:all.filter(x=>x.status==='In Progress').length,
    resolved:all.filter(x=>x.status==='Resolved').length,
    rejected:all.filter(x=>x.status==='Rejected').length
  };
  const active=counts.submitted+counts.progress;
  const resolutionRate=total?Math.round(counts.resolved/total*100):0;
  const highPriority=all.filter(x=>x.priority==='High'&&!['Resolved','Rejected'].includes(x.status)).length;
  const priorities=['High','Medium','Low'].map(name=>({name,count:all.filter(x=>x.priority===name).length}));
  const departments=data.departments.map(d=>({
    ...d,
    active:all.filter(x=>x.department===d.name&&!['Resolved','Rejected'].includes(x.status)).length,
    total:all.filter(x=>x.department===d.name).length
  })).sort((a,b)=>b.active-a.active);
  const recent=all.slice().sort((a,b)=>new Date(b.updatedAt||b.createdAt||0)-new Date(a.updatedAt||a.createdAt||0)).slice(0,6);
  $('#content').innerHTML=`<div class="dashboard-intro"><div><span class="live-pill">● LIVE SERVICE OVERVIEW</span><h2>Good day, operations team</h2><p>Here is the latest picture of citizen requests and service delivery.</p></div><div class="updated-stamp">Updated just now<br><small>Local project data</small></div></div>
    <div class="cards metric-cards">
      <div class="card metric-card"><span>Total complaints</span><strong>${total}</strong><small>All recorded requests</small><i class="metric-icon">▤</i></div>
      <div class="card metric-card"><span>Active workload</span><strong>${active}</strong><small>${counts.submitted} awaiting · ${counts.progress} in progress</small><i class="metric-icon">◷</i></div>
      <div class="card metric-card"><span>Resolved cases</span><strong>${counts.resolved}</strong><small>${resolutionRate}% resolution rate</small><i class="metric-icon">✓</i></div>
      <div class="card metric-card"><span>High priority active</span><strong>${highPriority}</strong><small>Needs focused attention</small><i class="metric-icon">!</i></div>
    </div>
    <div class="dashboard-grid">
      <section class="panel insight-panel"><div class="section-head"><div><h2>Complaint status</h2><p class="muted">Current distribution across all reports</p></div><span class="subtle-tag">OVERVIEW</span></div>
        <div class="status-visual"><div class="donut" style="--resolved:${total?counts.resolved/total*100:0}%;--progress:${total?(counts.resolved+counts.progress)/total*100:0}%;--submitted:${total?(counts.resolved+counts.progress+counts.submitted)/total*100:0}%"><div><strong>${total}</strong><span>RECORDS</span></div></div>
          <div class="status-legend">
            <div><span class="legend-dot submitted"></span><span>Submitted</span><b>${counts.submitted}</b></div>
            <div><span class="legend-dot inprogress"></span><span>In progress</span><b>${counts.progress}</b></div>
            <div><span class="legend-dot resolved"></span><span>Resolved</span><b>${counts.resolved}</b></div>
            <div><span class="legend-dot rejected"></span><span>Rejected</span><b>${counts.rejected}</b></div>
          </div>
        </div>
      </section>
      <section class="panel insight-panel"><div class="section-head"><div><h2>Priority distribution</h2><p class="muted">Demand by reported urgency</p></div><span class="subtle-tag">PRIORITY</span></div>
        <div class="priority-bars">${priorities.map(p=>`<div class="priority-row"><div><span>${p.name} priority</span><b>${p.count}</b></div><div class="bar-track"><span class="bar-fill ${p.name.toLowerCase()}" style="width:${total?p.count/total*100:0}%"></span></div></div>`).join('')}</div>
        <div class="insight-note"><b>${highPriority} active high-priority cases</b><span>Review these first in the operations queue.</span></div>
      </section>
    </div>
    <div class="dashboard-grid lower-grid">
      <section class="panel"><div class="section-head"><div><h2>Department workload</h2><p class="muted">Active complaints by service team</p></div><button class="text-action" data-go="departments">View departments →</button></div>
        <div class="department-bars">${departments.slice(0,6).map(d=>`<div class="department-row"><div><b>${esc(d.name)}</b><span>${d.active} active / ${d.total} total</span></div><div class="bar-track"><span class="bar-fill department-fill" style="width:${Math.max(3,active?d.active/Math.max(...departments.map(x=>x.active),1)*100:0)}%"></span></div></div>`).join('')||'<p class="empty">No department data available.</p>'}</div>
      </section>
      <section class="panel"><div class="section-head"><div><h2>Service health</h2><p class="muted">Quick operational indicators</p></div><span class="health-indicator">● DEMO</span></div>
        <div class="health-stat"><span>Resolution progress</span><b>${resolutionRate}%</b></div><div class="health-track"><span style="width:${resolutionRate}%"></span></div>
        <div class="health-stat"><span>Rejected requests</span><b>${counts.rejected}</b></div>
        <div class="health-stat"><span>Departments configured</span><b>${data.departments.length}</b></div>
        <button class="secondary wide-action" data-go="reports">Open operations & reports</button>
      </section>
    </div>
    <section class="panel recent-panel"><div class="section-head"><div><h2>Recently updated complaints</h2><p class="muted">Latest activity from the complaint register</p></div><button class="text-action" data-go="complaints">Open complaint register →</button></div>${tableMarkup(recent,false)}</section>
    <section class="panel queue-panel" id="priority-queue"><div class="section-head"><div><h2>Priority operations queue</h2><p class="muted">Open cases ordered by operational urgency</p></div><span class="subtle-tag">SLA AWARE</span></div><p class="muted">Loading queue…</p></section>`;
  $('#content').querySelectorAll('[data-go]').forEach(button=>button.onclick=()=>{view=button.dataset.go;render()});
  try{
    const queue=await api('/operations/queue');
    const items=Array.isArray(queue.items)?queue.items.slice(0,5):[];
    const queueEl=$('#priority-queue');
    if(!queueEl)return;
    queueEl.innerHTML=`<div class="section-head"><div><h2>Priority operations queue</h2><p class="muted">${queue.total??items.length} active cases · ordered by urgency</p></div><span class="subtle-tag">SLA AWARE</span></div>
      ${items.length?`<div class="queue-list">${items.map(item=>{const sla=String(item.sla?.status||'unavailable');const label=sla.replaceAll('-',' ');return `<div class="queue-item"><div class="queue-priority ${String(item.priority||'').toLowerCase()}">${esc(item.priority||'Normal')}</div><div class="queue-main"><b>${esc(item.title||'Untitled complaint')}</b><span>${esc(item.reference||'')} · ${esc(item.department||'Unassigned')}</span></div><div class="queue-meta">${statusBadge(item.status||'Submitted')}<small class="sla-label">${esc(label)}</small></div></div>`}).join('')}</div>`:'<p class="empty">No active cases in the operations queue.</p>'}`;
  }catch(error){const queueEl=$('#priority-queue');if(queueEl)queueEl.innerHTML='<div class="section-head"><div><h2>Priority operations queue</h2><p class="muted">Queue service is temporarily unavailable.</p></div></div>'}
}
function statusBadge(s){let cl=s==='Resolved'?'':s==='In Progress'?'progress':s==='Rejected'?'rejected':'pending';return `<span class="badge ${cl}">${esc(s)}</span>`}
function tableMarkup(rows,actions=true){return `<div class="table-wrap"><table><thead><tr><th>REFERENCE</th><th>ISSUE</th><th>AREA</th><th>DEPARTMENT</th><th>STATUS</th>${actions?'<th>ACTIONS</th>':''}</tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.reference)}</td><td><b>${esc(r.title)}</b><br><small>${esc(r.citizen)}</small></td><td>${esc(r.area)}</td><td>${esc(r.department)}</td><td>${statusBadge(r.status)}</td>${actions?`<td><div class="actions"><button data-edit="${r.id}">Edit</button><button data-delete="${r.id}">Delete</button></div></td>`:''}</tr>`).join('')||`<tr><td colspan="${actions?6:5}" class="empty">No complaints found.</td></tr>`}</tbody></table></div>`}
let complaintSearchState={search:'',status:'',priority:'',department:'',page:1,pageSize:10};
async function complaintTable(){
  const params=new URLSearchParams({
    q:complaintSearchState.search,
    status:complaintSearchState.status,
    priority:complaintSearchState.priority,
    department:complaintSearchState.department,
    page:String(complaintSearchState.page),
    pageSize:String(complaintSearchState.pageSize),
    sortBy:'reference',
    sortOrder:'desc'
  });
  try{
    const result=await api('/complaints/search?'+params.toString());
    const rows=result.items;
    $('#content').innerHTML=`<div class="panel">
      <div class="register-heading"><h2>Complaint register <span style="font-weight:400;color:#899799">· ${result.total} records</span></h2><a class="export-link" href="/api/complaints/export.csv">Export CSV</a><label class="import-link">Import CSV<input id="complaint-import" type="file" accept=".csv,text/csv" hidden></label></div>
      <div class="filters">
        <label class="filter-search">Search<input id="complaint-search" type="search" placeholder="Search reference, issue, citizen or area" value="${esc(complaintSearchState.search)}"></label>
        <label>Status<select id="filter-status"><option value="">All statuses</option>${['Submitted','In Progress','Resolved','Rejected'].map(v=>`<option value="${v}" ${complaintSearchState.status===v?'selected':''}>${v}</option>`).join('')}</select></label>
        <label>Priority<select id="filter-priority"><option value="">All priorities</option>${['Low','Medium','High'].map(v=>`<option value="${v}" ${complaintSearchState.priority===v?'selected':''}>${v}</option>`).join('')}</select></label>
        <label>Department<select id="filter-department"><option value="">All departments</option>${data.departments.map(d=>`<option value="${esc(d.name)}" ${complaintSearchState.department===d.name?'selected':''}>${esc(d.name)}</option>`).join('')}</select></label>
        <button id="clear-filters" class="secondary" type="button">Clear</button>
      </div>
      ${tableMarkup(rows)}
      <div class="pagination">
        <span>Page ${result.page} of ${Math.max(result.totalPages,1)} · Showing ${rows.length} of ${result.total}</span>
        <div class="actions">
          <button id="previous-page" class="secondary" type="button" ${result.page<=1?'disabled':''}>Previous</button>
          <button id="next-page" class="secondary" type="button" ${result.page>=result.totalPages?'disabled':''}>Next</button>
        </div>
      </div>
    </div>`;
    $('#complaint-import').onchange=async(event)=>{
      const file=event.target.files?.[0];
      if(!file)return;
      if(file.size>1024*1024){toast('CSV file must be 1 MB or smaller');event.target.value='';return;}
      try{
        const csv=await file.text();
        const result=await api('/complaints/import',{method:'POST',body:JSON.stringify({csv})});
        toast(`${result.imported} complaints imported successfully`);
        await load();
      }catch(error){toast(error.message)}
      finally{event.target.value=''}
    };
    const refresh=()=>{
      complaintSearchState={
        ...complaintSearchState,
        search:$('#complaint-search').value,
        status:$('#filter-status').value,
        priority:$('#filter-priority').value,
        department:$('#filter-department').value,
        page:1
      };
      complaintTable();
    };
    let searchTimer;
    $('#complaint-search').oninput=()=>{
      clearTimeout(searchTimer);
      searchTimer=setTimeout(refresh,250);
    };
    ['#filter-status','#filter-priority','#filter-department'].forEach(selector=>$(selector).onchange=refresh);
    $('#clear-filters').onclick=()=>{
      complaintSearchState={search:'',status:'',priority:'',department:'',page:1,pageSize:10};
      complaintTable();
    };
    $('#previous-page').onclick=()=>{
      complaintSearchState.page=Math.max(1,complaintSearchState.page-1);
      complaintTable();
    };
    $('#next-page').onclick=()=>{
      complaintSearchState.page+=1;
      complaintTable();
    };
    $('#content').querySelectorAll('[data-edit]').forEach(button=>button.onclick=()=>openModal(data.complaints.find(item=>item.id===button.dataset.edit)));
    $('#content').querySelectorAll('[data-delete]').forEach(button=>button.onclick=()=>remove(button.dataset.delete));
  }catch(error){
    $('#content').innerHTML=`<div class="panel"><p role="alert">Unable to load complaints: ${esc(error.message)}</p><button id="retry-complaints" class="secondary" type="button">Retry</button></div>`;
    $('#retry-complaints').onclick=()=>complaintTable();
  }
}
function trackingView(){
  $('#content').innerHTML=\`<div class="panel tracking-panel">
    <h2>Track your complaint</h2>
    <p class="muted">Enter the reference number and the citizen name used when the complaint was submitted.</p>
    <form id="track-form" class="tracking-form">
      <label>Complaint reference<input name="reference" required maxlength="40" placeholder="Example: CT-1001"></label>
      <label>Citizen name<input name="citizen" required maxlength="160" autocomplete="name"></label>
      <button class="primary">Find complaint</button>
    </form>
    <div id="tracking-result" aria-live="polite"></div>
  </div>\`;
  $('#track-form').onsubmit=async(event)=>{
    event.preventDefault();
    const values=Object.fromEntries(new FormData(event.currentTarget));
    const result=$('#tracking-result');
    result.textContent='Looking up your complaint…';
    try{
      const item=await api('/track/'+encodeURIComponent(values.reference.trim())+'?citizen='+encodeURIComponent(values.citizen.trim()));
      result.innerHTML=\`<div class="tracking-result">
        <div class="tracking-result-heading"><div><span class="eyebrow">\${esc(item.reference)}</span><h3>\${esc(item.title)}</h3></div>\${statusBadge(item.status)}</div>
        <p><b>Department:</b> \${esc(item.department||'Not assigned')} · <b>Area:</b> \${esc(item.area)}</p>
        <h4>Progress timeline</h4>
        <ol class="timeline">\${item.timeline.map(event=>\`<li><b>\${esc(event.status||event.type)}</b><time>\${new Date(event.timestamp).toLocaleString()}</time></li>\`).join('')||'<li>Initial status recorded; timestamp unavailable.</li>'}</ol>
        \${item.canLeaveFeedback?\`<form id="feedback-form" class="feedback-form"><h4>Rate the resolution</h4><label>Rating<select name="rating" required><option value="">Choose rating</option><option value="5">5 – Excellent</option><option value="4">4 – Good</option><option value="3">3 – Average</option><option value="2">2 – Poor</option><option value="1">1 – Very poor</option></select></label><label>Comments<textarea name="comment" rows="3" maxlength="1000" placeholder="Share your experience (optional)"></textarea></label><button class="primary">Submit feedback</button></form>\`:item.status==='Resolved'?'<p class="muted">Feedback has already been submitted for this complaint.</p>':''}
      </div>\`;
      const feedback=$('#feedback-form');
      if(feedback)feedback.onsubmit=async(e)=>{
        e.preventDefault();
        const payload=Object.fromEntries(new FormData(feedback));
        payload.rating=Number(payload.rating);
        try{
          await api('/track/'+encodeURIComponent(values.reference.trim())+'/feedback?citizen='+encodeURIComponent(values.citizen.trim()),{method:'POST',body:JSON.stringify(payload)});
          toast('Thank you for your feedback');
          trackingView();
        }catch(error){toast(error.message)}
      };
    }catch(error){result.innerHTML=\`<p class="tracking-error" role="alert">\${esc(error.message)}</p>\`;}
  };
}
async function reportsView(){
  $('#content').innerHTML='<div class="panel"><p>Loading reports…</p></div>';
  try{
    const [workload,audit,readiness,feedback]=await Promise.all([
      api('/departments/workload'),
      api('/audit/verify'),
      api('/operations/readiness'),
      api('/analytics/feedback')
    ]);
    $('#content').innerHTML=\`<div class="cards">
      <div class="card"><span>Departments</span><strong>\${workload.totalDepartments}</strong><small>Configured service teams</small></div>
      <div class="card"><span>Feedback responses</span><strong>\${feedback.count}</strong><small>Average rating: \${feedback.average.toFixed(2)} / 5</small></div>
      <div class="card"><span>Audit events</span><strong>\${audit.eventCount}</strong><small>\${audit.valid?'Chain verified':'Integrity issue detected'}</small></div>
      <div class="card"><span>System readiness</span><strong>\${readiness.ready?'Ready':'Review'}</strong><small>\${readiness.checks.filter(x=>x.ready).length} of \${readiness.checks.length} checks passed</small></div>
    </div>
    <div class="panel report-panel"><div class="report-heading"><h2>Department workload</h2><a class="export-link" href="/api/data/backup">Download backup</a></div>
      <div class="table-wrap"><table><thead><tr><th>DEPARTMENT</th><th>ACTIVE</th><th>RESOLVED</th><th>CAPACITY</th><th>STATUS</th></tr></thead><tbody>
      \${workload.items.map(item=>\`<tr><td><b>\${esc(item.name)}</b><br><small>\${esc(item.category)}</small></td><td>\${item.activeCount}</td><td>\${item.resolvedCount}</td><td>\${item.capacity.projected} / \${item.capacity.capacity}</td><td><span class="badge \${item.capacity.status==='over-capacity'?'rejected':item.capacity.status==='near-capacity'?'progress':''}">\${esc(item.capacity.status)}</span></td></tr>\`).join('')}
      </tbody></table></div>
    </div>
    <div class="panel report-panel"><h2>Operational checks</h2><ul class="readiness-list">\${readiness.checks.map(item=>\`<li><span>\${esc(item.name.replaceAll('_',' '))}</span><b class="\${item.ready?'ready':'not-ready'}">\${item.ready?'PASS':'CHECK'}</b></li>\`).join('')}</ul>
      <p><a class="export-link" href="/api/reports/anonymized" target="_blank" rel="noopener">View anonymized report</a></p>
    </div>\`;
  }catch(error){$('#content').innerHTML=\`<div class="panel"><p role="alert">Unable to load reports: \${esc(error.message)}</p><button id="retry-reports" class="secondary">Retry</button></div>\`;$('#retry-reports').onclick=reportsView}
}
function departmentView(){$('#content').innerHTML=`<div class="panel"><h2>Service departments</h2><p class="muted">Departments available for complaint routing</p>${data.departments.map(d=>`<div class="dept"><b>${esc(d.name)}</b><span>${esc(d.category)}</span></div>`).join('')}</div>`}
const fields=[['title','Issue title','text'],['description','Description','textarea'],['citizen','Citizen name','text'],['area','Area / locality','text'],['department','Department','select'],['priority','Priority','select2'],['status','Status','status']];
function openModal(item=null){editing=item;$('#form-title').textContent=item?'Update complaint':'New complaint';$('#fields').innerHTML=fields.map(([n,l,t])=>`<div class="field"><label>${l}</label>${t==='textarea'?`<textarea name="${n}" rows="3" required>${esc(item?.[n]||'')}</textarea>`:t==='select'?`<select name="${n}">${data.departments.map(d=>`<option ${item?.department===d.name?'selected':''}>${esc(d.name)}</option>`).join('')}</select>`:t==='select2'?`<select name="${n}">${['Low','Medium','High'].map(v=>`<option ${item?.priority===v?'selected':''}>${v}</option>`).join('')}</select>`:t==='status'?`<select name="${n}">${['Submitted','In Progress','Resolved','Rejected'].map(v=>`<option ${item?.status===v?'selected':''}>${v}</option>`).join('')}</select>`:`<input name="${n}" value="${esc(item?.[n]||'')}" required>`}</div>`).join('');$('#backdrop').classList.remove('hidden')}
async function remove(id){if(!confirm('Delete this complaint?'))return;try{await api('/complaints/'+id,{method:'DELETE'});await load();toast('Complaint deleted')}catch(e){toast(e.message)}}
document.querySelectorAll('.nav').forEach(b=>b.onclick=()=>{view=b.dataset.view;render()});$('#add').onclick=()=>{if(view==='dashboard')view='complaints';openModal()};$('#close').onclick=$('#cancel').onclick=()=>$('#backdrop').classList.add('hidden');$('#form').onsubmit=async e=>{e.preventDefault();let body=Object.fromEntries(new FormData(e.target));try{await api('/complaints'+(editing?'/'+editing.id:''),{method:editing?'PUT':'POST',body:JSON.stringify(body)});$('#backdrop').classList.add('hidden');await load();toast('Complaint saved successfully')}catch(err){toast(err.message)}};load().catch(e=>toast(e.message));