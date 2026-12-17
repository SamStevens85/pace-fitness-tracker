'use strict';
(() => {
  const STORAGE_KEY = 'pace-fitness-v1';
  // Keep the original storage key: existing installations upgrade in place.
  const DEFAULT_TARGETS = {steps:8000,calories:2000,protein:120,water:2000,gym:3,walk:20,weight:null};
  const TARGET_KEYS = Object.keys(DEFAULT_TARGETS);
  const MEASUREMENTS = {leftArm:'Left arm',rightArm:'Right arm',bust:'Bust',underBust:'Under bust',stomach:'Stomach',hips:'Hips',leftLeg:'Left leg',rightLeg:'Right leg'};
  const METRICS = ['steps','calories','protein','water','weight','gym','cardio','walk',...Object.keys(MEASUREMENTS)];
  const COLORS = {steps:'⌁',calories:'◉',protein:'✳',water:'◈',weight:'↘',gym:'✦',cardio:'♥',walk:'♧'};
  const LABELS = {steps:'Steps',calories:'Calories',protein:'Protein',water:'Water',weight:'Weight',gym:'Gym',cardio:'Cardio',walk:'Daily walk',...MEASUREMENTS};
  const UNITS = {steps:'',calories:'kcal',protein:'g',water:'ml',weight:'kg',gym:'sessions',cardio:'sessions',walk:'min',...Object.fromEntries(Object.keys(MEASUREMENTS).map(key=>[key,'cm']))};
  const MS_DAY = 86400000;
  const $ = id => document.getElementById(id);
  function localDate(day = new Date()) {return `${day.getFullYear()}-${String(day.getMonth()+1).padStart(2,'0')}-${String(day.getDate()).padStart(2,'0')}`;}
  function parseDate(value) {const [y,m,d]=value.split('-').map(Number);return new Date(y,m-1,d,12);}
  function addDays(value,delta) {const d=parseDate(value);d.setDate(d.getDate()+delta);return localDate(d);}
  function weekStart(date) {const d=parseDate(date);d.setDate(d.getDate()-((d.getDay()+6)%7));return localDate(d);}
  function monthStart(date) {return date.substring(0,7)+'-01';}
  function monthEnd(date) {const d=parseDate(monthStart(date));d.setMonth(d.getMonth()+1);d.setDate(0);return localDate(d);}
  function dateRange(start,end) {const days=[];for(let date=start;date<=end;date=addDays(date,1))days.push(date);return days;}
  function fmt(num,maximumFractionDigits=0) {return new Intl.NumberFormat('en-GB',{maximumFractionDigits}).format(num);}
  function fmtDay(date,options={day:'numeric',month:'short'}) {return parseDate(date).toLocaleDateString('en-GB',options);}
  function numberOrNull(value) {return value === null||value===undefined||value===''?null:Number(value);}
  function validDate(value) {return /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value)&&localDate(parseDate(value))===value;}
  function emptyRecord() {return {steps:null,calories:null,protein:null,water:null,weight:null,gym:0,cardio:0,walk:null,measurements:Object.fromEntries(Object.keys(MEASUREMENTS).map(key=>[key,null])),notes:''};}
  function normalize(data) {
    if(!data||typeof data!=='object'||Array.isArray(data)||!data.targets||typeof data.entries!=='object'||!data.entries||Array.isArray(data.entries)) throw new Error('This is not a valid Pace backup.');
    const targets={};
    for (const key of TARGET_KEYS){
      // v1 backups have no walk target; do not reject or discard existing data.
      const n=numberOrNull(key==='walk'&&data.targets[key]===undefined?20:data.targets[key]);
      if(key==='weight'&&n===null){targets[key]=null;continue;}
      if(!Number.isFinite(n)||n<=0||(key==='gym'&&(!Number.isInteger(n)||n>28))||(!['weight','protein'].includes(key)&&!Number.isInteger(n)))throw new Error(`Invalid target: ${key}`);
      targets[key]=n;
    }
    const entries={};
    if(Object.keys(data.entries).length>15000)throw new Error('Backup has too many entries.');
    for(const [date,item] of Object.entries(data.entries)) {
      if(!validDate(date)||!item||typeof item!=='object'||Array.isArray(item))throw new Error('Backup contains an invalid dated entry.');
      const e=emptyRecord();
      for(const key of METRICS.filter(key=>!MEASUREMENTS[key])){
        const value=numberOrNull(item[key]);
        if(['gym','cardio'].includes(key)&&value===null){e[key]=0;continue;}
        if(value!==null&&(!Number.isFinite(value)||value<0||(key==='weight'&&value===0)||(['steps','calories','water','gym','cardio','walk'].includes(key)&&!Number.isInteger(value))||(['gym','cardio'].includes(key)&&value>28)))throw new Error(`Invalid ${key} on ${date}`);
        e[key]=value;
      }
      if(item.measurements!==undefined&&(typeof item.measurements!=='object'||item.measurements===null||Array.isArray(item.measurements)))throw new Error(`Invalid measurements on ${date}`);
      for(const key of Object.keys(MEASUREMENTS)){
        const value=numberOrNull(item.measurements?.[key]);
        if(value!==null&&(!Number.isFinite(value)||value<=0))throw new Error(`Invalid ${MEASUREMENTS[key]} on ${date}`);
        e.measurements[key]=value;
      }
      e.notes=typeof item.notes==='string'?item.notes.slice(0,2000):'';
      entries[date]=e;
    }
    return {targets,entries};
  }
  function load() {try{const raw=localStorage.getItem(STORAGE_KEY);return raw?normalize(JSON.parse(raw)):{targets:{...DEFAULT_TARGETS},entries:{}};}catch(error){console.error(error);return {targets:{...DEFAULT_TARGETS},entries:{}};}}
  let state=load(),selectedDate=localDate(),period='week',periodAnchor=localDate(),chartMetric='steps',gymInput=0,cardioInput=0,toastTimer;
  function persist(next) {try{localStorage.setItem(STORAGE_KEY,JSON.stringify(next));state=next;return true;}catch(error){console.error(error);toast('Cannot save on this device. Export a backup or check available storage.');return false;}}
  function toast(message) {const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3500);}
  function ratio(a,b) {return b>0?Math.min(100,Math.max(0,a/b*100)):0;}
  function sum(range,key) {return range.reduce((n,d)=>n+(state.entries[d]?.[key]??0),0);}
  function present(range,key) {return range.map(d=>state.entries[d]?.[key]).filter(v=>v!==null&&v!==undefined);}
  function average(range,key) {const values=present(range,key);return values.length?values.reduce((a,b)=>a+b,0)/values.length:null;}
  function targetMet(key,value) {return key==='calories'?value<=state.targets.calories:value>=state.targets[key];}
  function progressStatus(record,date) {
    if(!record)return 'Not logged';
    if(date>localDate())return 'Future entry';
    return 'Recorded';
  }
  function gymWeek(anchor,until=addDays(weekStart(anchor),6)) {const start=weekStart(anchor),end=addDays(start,6);return sum(dateRange(start,end<until?end:until),'gym');}
  function gymPace(date) {
    const t=state.targets.gym,count=gymWeek(date,date),days=Math.floor((parseDate(date)-parseDate(weekStart(date)))/MS_DAY)+1;
    if(count>=t)return {text:'Weekly goal met!',badge:'Goal reached'};
    if(!dateRange(weekStart(date),date).some(d=>state.entries[d]))return {text:'Log a gym visit to start your week.',badge:'Ready to go'};
    return count>=t*days/7?{text:'You’re on pace for your weekly gym goal.',badge:'On pace'}:{text:'A little behind this week’s gym pace.',badge:'Behind pace'};
  }
  function metricMarkup(key,entry) {
    const value=entry?.[key]??null,target=state.targets[key],isWeight=key==='weight';
    let display=value===null?'—':fmt(value,key==='weight'||key==='protein'?1:0);
    const noTarget=key==='cardio';
    const subtitle=isWeight?(target?`Goal ${fmt(target,1)} kg`:'No weight goal set'):noTarget?'Optional · no target':(key==='calories'?`At or under ${fmt(target)} kcal`:`At or over ${fmt(target)} ${UNITS[key]}`);
    const percent=value===null||noTarget?0:ratio(value,target);
    const isMet=value!==null&&!isWeight&&targetMet(key,value);
    const label=value===null?'Not yet logged':isWeight?'Weight recorded':noTarget?'Sessions recorded':isMet?'Target met':key==='calories'?'Over daily limit':`${fmt(percent)}% of goal`;
    const bad=key==='calories'&&value!==null&&value>target;
    return `<article class="metric-card"><div class="metric-top"><span class="metric-label">${LABELS[key]}</span><span class="metric-icon" aria-hidden="true">${COLORS[key]}</span></div><div class="metric-value">${display} <small>${key==='steps'?'':UNITS[key]}</small></div><p class="metric-sub">${subtitle}</p><div class="track${bad?' over':''}"><div style="width:${isWeight||noTarget?0:percent}%"></div></div><div class="status${bad?' warn':''}">${label}</div></article>`;
  }
  function latestMeasurement(key,until=localDate(),from='0001-01-01') {
    return Object.keys(state.entries).filter(d=>d>=from&&d<=until&&state.entries[d].measurements?.[key]!=null).sort().at(-1)??null;
  }
  function monthOf(date,delta=0) {const d=parseDate(monthStart(date));d.setMonth(d.getMonth()+delta);return localDate(d);}
  function tile(name,value,detail) {return `<article class="measure-tile"><div class="measure-name">${name}</div><strong>${value===null?'—':`${fmt(value,1)} <small>cm</small>`}</strong><p class="measure-info">${detail}</p></article>`;}
  function renderLatestMeasurements() {
    $('today-measurements').innerHTML=Object.entries(MEASUREMENTS).map(([key,label])=>{
      const date=latestMeasurement(key);return tile(label,date?state.entries[date].measurements[key]:null,date?`Last: ${fmtDay(date,{day:'numeric',month:'short',year:'numeric'})}`:'Not yet measured');
    }).join('');
  }
  function renderToday(){
    const today=localDate(),entry=state.entries[today],start=weekStart(today),count=gymWeek(today,today),t=state.targets.gym;
    $('today-date').textContent=parseDate(today).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
    $('hero-gym').innerHTML=`${fmt(count)} <span>/ ${fmt(t)}</span>`;
    $('hero-gym-badge').textContent=gymPace(today).badge;
    $('hero-gym-progress').style.width=ratio(count,t)+'%';
    $('gym-week-range').textContent=`${fmtDay(start)} – ${fmtDay(addDays(start,6))} · Monday to Sunday`;
    $('today-metrics').innerHTML=['steps','water','calories','protein','walk','weight','cardio'].map(key=>metricMarkup(key,entry)).join('')+`<article class="metric-card"><div class="metric-top"><span class="metric-label">Gym today</span><span class="metric-icon">✦</span></div><div class="metric-value">${entry?fmt(entry.gym):'—'} <small>sessions</small></div><p class="metric-sub">${fmt(count)} / ${fmt(t)} this week</p><div class="track"><div style="width:${ratio(count,t)}%"></div></div><div class="status">${entry?'Recorded':'Not yet logged'}</div></article>`;
    $('week-insight').textContent=gymPace(today).text;
    renderLatestMeasurements();
  }
  function renderLog(){
    $('entry-date').max='9999-12-31';$('entry-date').value=selectedDate;
    const e=state.entries[selectedDate]||emptyRecord();
    for(const key of ['steps','calories','protein','water','weight','walk'])$('entry-'+key).value=e[key]===null?'':e[key];
    for(const key of Object.keys(MEASUREMENTS))$('measure-'+key).value=e.measurements[key]??'';
    $('entry-notes').value=e.notes||'';gymInput=e.gym||0;$('gym-count').textContent=gymInput;cardioInput=e.cardio||0;$('cardio-count').textContent=cardioInput;
    $('delete-entry').hidden=!state.entries[selectedDate];$('entry-status').textContent=state.entries[selectedDate]?'Editing a saved entry.':'No entry saved for this date.';
  }
  function renderGoals(){for(const key of TARGET_KEYS)$('goal-'+key).value=state.targets[key]??'';}
  function bounds(){const start=period==='week'?weekStart(periodAnchor):monthStart(periodAnchor);return {start,end:period==='week'?addDays(start,6):monthEnd(start)};}
  function periodOffset(delta){let base=period==='week'?weekStart(periodAnchor):monthStart(periodAnchor);if(period==='week')base=addDays(base,delta*7);else{const d=parseDate(base);d.setMonth(d.getMonth()+delta);base=localDate(d);}periodAnchor=base;renderProgress();}
  function periodRecordDates(){const {start,end}=bounds(),today=localDate();return dateRange(start,end<today?end:today).filter(d=>d<=today);}
  function summaryCard(label,value,detail){return `<article class="summary-card"><div class="summary-label">${label}</div><strong>${value}</strong><small>${detail}</small></article>`;}
  function renderProgress(){
    const {start,end}=bounds(),dates=periodRecordDates(),entries=dates.filter(d=>!!state.entries[d]),gym=sum(dates,'gym'),steps=average(dates,'steps'),cal=average(dates,'calories'),protein=average(dates,'protein'),water=average(dates,'water');
    $('period-label').textContent=period==='week'?`${fmtDay(start)} – ${fmtDay(end)}`:fmtDay(start,{month:'long',year:'numeric'});
    $('period-week').classList.toggle('selected',period==='week');$('period-month').classList.toggle('selected',period==='month');$('period-week').setAttribute('aria-pressed',period==='week');$('period-month').setAttribute('aria-pressed',period==='month');
    $('period-next').disabled=period==='week'?weekStart(periodAnchor)>=weekStart(localDate()):monthStart(periodAnchor)>=monthStart(localDate());
    const fmtAvg=(n,key)=>n===null?'—':fmt(n,key==='protein'?1:0);
    const hit=(key)=>{const recorded=present(dates,key);return `${recorded.filter(v=>targetMet(key,v)).length}/${recorded.length} recorded days met`;};
    const weights=present(dates,'weight');let weightChange=weights.length>=2?`${weights.at(-1)-weights[0]>0?'+':''}${fmt(weights.at(-1)-weights[0],1)} kg`:'—';
    let gymDetail=period==='week'?`of ${state.targets.gym} weekly goal`:'total for calendar month';
    const cardio=sum(dates,'cardio'),walks=present(dates,'walk');
    $('progress-summary').innerHTML=[summaryCard('Days logged',`${entries.length} / ${dates.length}`,'elapsed days'),summaryCard('Avg steps',fmtAvg(steps,'steps'),hit('steps')),summaryCard('Avg water',fmtAvg(water,'water')+' ml',hit('water')),summaryCard('Avg calories',fmtAvg(cal,'calories')+' kcal',hit('calories')),summaryCard('Avg protein',fmtAvg(protein,'protein')+' g',hit('protein')),summaryCard('Daily walks',`${walks.filter(v=>v>=state.targets.walk).length}/${walks.length}`,'recorded days met minimum'),summaryCard('Walk minutes',fmt(sum(dates,'walk'))+' min',`${walks.length} recorded days`),summaryCard('Gym sessions',String(gym),gymDetail),summaryCard('Cardio sessions',fmt(cardio),'no target'),summaryCard('Weight change',weightChange,`${weights.length} weight readings`)].join('');
    $('chart-metric').value=chartMetric;$('chart-title').textContent=MEASUREMENTS[chartMetric]?`${LABELS[chartMetric]} · monthly`:LABELS[chartMetric];renderChart(dates);renderGymHistory(start,end);renderMeasurementProgress(end);
  }
  function renderMeasurementProgress(end) {
    const selected=monthStart(end),until=monthEnd(selected)<localDate()?monthEnd(selected):localDate();
    $('measurement-progress').innerHTML=Object.entries(MEASUREMENTS).map(([key,label])=>{
      const current=latestMeasurement(key,until,selected);
      const previous=latestMeasurement(key,addDays(selected,-1));
      const v=current?state.entries[current].measurements[key]:null;
      const delta=current&&previous?v-state.entries[previous].measurements[key]:null;
      return tile(label,v,current?`${fmtDay(current)} · ${delta===null?'No earlier month':`${delta>0?'+':''}${fmt(delta,1)} cm vs prior recorded month`}`:'No reading this month');
    }).join('');
    const heading=document.querySelector('.measurement-summary .form-hint');
    heading.textContent=`${fmtDay(selected,{month:'long',year:'numeric'})}: latest reading per body area, with change from the previous recorded month (if available).`;
  }
  function renderChart(dates){
    if(MEASUREMENTS[chartMetric]){renderMonthlyMeasurementChart();return;}
    $('measurement-months').hidden=true;$('measurement-months').replaceChildren();
    const today=localDate(),vals=dates.map(d=>state.entries[d]?.[chartMetric]??null),real=vals.filter(v=>v!==null),peak=Math.max(1,...real,chartMetric==='weight'?0:state.targets[chartMetric]??0);
    if(!real.length){$('chart').innerHTML='<p class="no-data">Nothing logged for this metric in this period yet.</p>';$('chart-key').textContent='Save daily entries to see your trend.';return;}
    if(chartMetric==='weight'){
      const points=vals.map((v,i)=>v===null?null:{x:dates.length===1?50:5+90*i/(dates.length-1),v});const min=Math.min(...real),max=Math.max(...real),span=Math.max(max-min,1);
      const segments=[];let segment=[];for(const p of points){if(!p){if(segment.length)segments.push(segment);segment=[];continue;}segment.push(`${p.x},${88-(p.v-min)/span*71}`);}if(segment.length)segments.push(segment);
      const dots=points.filter(Boolean).map(p=>`<circle cx="${p.x}" cy="${88-(p.v-min)/span*71}" r="1.25" fill="#1b7659"/>`).join('');
      $('chart').innerHTML=`<svg viewBox="0 0 100 100" role="img" aria-label="Weight readings in kg, ranging from ${fmt(min,1)} to ${fmt(max,1)}. Missing dates are shown as gaps." preserveAspectRatio="none"><line x1="3" x2="98" y1="88" y2="88" stroke="#dae5dd" stroke-width=".4"/><line x1="3" x2="98" y1="17" y2="17" stroke="#eef2ed" stroke-width=".4"/>${segments.map(s=>`<polyline points="${s.join(' ')}" fill="none" stroke="#42896b" stroke-width="1.4" vector-effect="non-scaling-stroke"/>`).join('')}${dots}</svg>`;
      $('chart-key').textContent=`Weight readings: ${real.length} · min ${fmt(min,1)} kg · max ${fmt(max,1)} kg · gaps mean no entry`;return;
    }
    $('chart').innerHTML=`<div class="bar-chart">${dates.map((d,i)=>{const v=vals[i],h=v===null?0:Math.max(3,Math.round(100*v/peak));const tick=period==='week'?fmtDay(d,{weekday:'short'}):String(Number(d.substring(8)));return `<div class="bar-item" title="${fmtDay(d)}: ${v===null?'not logged':fmt(v,1)+' '+UNITS[chartMetric]}"><div class="bar-fill ${v===null?'zero':''} ${d===today?'today':''}" style="height:${v===null?3:h}%"></div><span class="bar-tick">${period==='week'||i%5===0||i===dates.length-1?tick:''}</span></div>`;}).join('')}</div>`;
    $('chart-key').innerHTML=`<span class="chart-dot"></span> ${real.length} recorded ${real.length===1?'day':'days'} · highest ${fmt(Math.max(...real),1)} ${UNITS[chartMetric]} · blank days shown as short pale bars`;
  }
  function renderMonthlyMeasurementChart() {
    const end=monthStart(bounds().end),months=Array.from({length:12},(_,i)=>monthOf(end,i-11));
    const dates=months.map(m=>latestMeasurement(chartMetric,monthEnd(m)<localDate()?monthEnd(m):localDate(),m));
    const vals=dates.map(d=>d?state.entries[d].measurements[chartMetric]:null),real=vals.filter(v=>v!==null);
    $('measurement-months').hidden=false;
    $('measurement-months').innerHTML=months.map((m,i)=>`<div class="month-row"><span>${fmtDay(m,{month:'short',year:'numeric'})}</span><strong>${vals[i]===null?'—':fmt(vals[i],1)+' cm'}</strong></div>`).join('');
    if(!real.length){$('chart').innerHTML='<p class="no-data">No monthly readings for this measurement in the selected 12 months.</p>';$('chart-key').textContent='Record a measurement to see your monthly trend.';return;}
    const min=Math.min(...real),max=Math.max(...real),span=Math.max(max-min,1);
    const segments=[];let part=[];const dots=[];
    vals.forEach((v,i)=>{if(v===null){if(part.length)segments.push(part);part=[];return;}const x=5+90*i/11,y=88-(v-min)/span*71;part.push(`${x},${y}`);dots.push(`<circle cx="${x}" cy="${y}" r="1.25" fill="#1b7659"/>`);});
    if(part.length)segments.push(part);
    $('chart').innerHTML=`<svg viewBox="0 0 100 100" role="img" aria-label="Monthly ${LABELS[chartMetric]} readings, minimum ${fmt(min,1)} cm and maximum ${fmt(max,1)} cm; gaps indicate months without readings." preserveAspectRatio="none"><line x1="3" x2="98" y1="88" y2="88" stroke="#dae5dd" stroke-width=".4"/>${segments.map(s=>`<polyline points="${s.join(' ')}" fill="none" stroke="#42896b" stroke-width="1.4" vector-effect="non-scaling-stroke"/>`).join('')}${dots.join('')}</svg>`;
    $('chart-key').textContent=`12 months through ${fmtDay(end,{month:'short',year:'numeric'})} · ${real.length} recorded months · ${fmt(min,1)}–${fmt(max,1)} cm · gaps mean no monthly reading`;
  }
  function renderGymHistory(start,end){
    const weeks=[];for(let cursor=weekStart(start);cursor<=end;cursor=addDays(cursor,7)){
      const endWeek=addDays(cursor,6),today=localDate();if(cursor>today)break;
      const days=dateRange(cursor,endWeek<today?endWeek:today),sessions=sum(days,'gym'),hasEntry=days.some(d=>state.entries[d]);
      const status=!hasEntry?'Not logged':sessions>=state.targets.gym?'Goal met':endWeek>today?'In progress':'Below target';
      weeks.push(`<div class="gym-week"><div class="gym-week-head"><strong>${fmtDay(cursor)} – ${fmtDay(endWeek)}</strong><span>${sessions}/${state.targets.gym} · ${status}</span></div><div class="track"><div style="width:${ratio(sessions,state.targets.gym)}%"></div></div></div>`);
    }
    $('gym-history').innerHTML=weeks.join('')||'<p class="form-hint">No weeks to show.</p>';
  }
  function showView(view){
    for(const section of document.querySelectorAll('.view')){const active=section.id==='view-'+view;section.hidden=!active;section.classList.toggle('active',active);}
    for(const b of document.querySelectorAll('.nav-item')){const active=b.dataset.view===view;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
    if(view==='today')renderToday();if(view==='log')renderLog();if(view==='goals')renderGoals();if(view==='progress')renderProgress();window.scrollTo(0,0);
  }
  document.addEventListener('click',e=>{const nav=e.target.closest('[data-view]');if(nav)showView(nav.dataset.view);});
  $('entry-date').addEventListener('change',e=>{if(!validDate(e.target.value)){toast('Choose a valid date.');return;}selectedDate=e.target.value;renderLog();});
  $('gym-minus').addEventListener('click',()=>{$('gym-count').textContent=gymInput=Math.max(0,gymInput-1);});
  $('gym-plus').addEventListener('click',()=>{$('gym-count').textContent=gymInput=Math.min(28,gymInput+1);});
  $('cardio-minus').addEventListener('click',()=>{$('cardio-count').textContent=cardioInput=Math.max(0,cardioInput-1);});
  $('cardio-plus').addEventListener('click',()=>{$('cardio-count').textContent=cardioInput=Math.min(28,cardioInput+1);});
  $('log-form').addEventListener('submit',e=>{
    e.preventDefault();if(!validDate(selectedDate)){toast('Select a valid date.');return;}
    const record=emptyRecord();for(const key of ['steps','calories','protein','water','weight','walk']){const input=$('entry-'+key);if(input.value!==''&&!input.checkValidity()){toast(`Check ${LABELS[key].toLowerCase()} value.`);return;}record[key]=numberOrNull(input.value);}
    for(const key of Object.keys(MEASUREMENTS)){const input=$('measure-'+key);if(input.value!==''&&!input.checkValidity()){toast(`Check ${MEASUREMENTS[key]} measurement.`);return;}record.measurements[key]=numberOrNull(input.value);}
    record.gym=gymInput;record.cardio=cardioInput;record.notes=$('entry-notes').value.slice(0,2000);
    const next=structuredClone(state);next.entries[selectedDate]=record;
    if(persist(next)){renderLog();$('entry-status').textContent=`Saved ${fmtDay(selectedDate,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}.`;toast('Daily entry saved ✓');}
  });
  $('delete-entry').addEventListener('click',()=>{if(!state.entries[selectedDate]||!confirm(`Delete your entry for ${fmtDay(selectedDate)}?`))return;const next=structuredClone(state);delete next.entries[selectedDate];if(persist(next)){renderLog();toast('Entry deleted.');}});
  $('goals-form').addEventListener('submit',e=>{e.preventDefault();const next=structuredClone(state);for(const key of TARGET_KEYS){const input=$('goal-'+key);if(!input.checkValidity()){toast(`Check ${LABELS[key].toLowerCase()} target.`);return;}next.targets[key]=numberOrNull(input.value);}
    try{next.targets=normalize({targets:next.targets,entries:{}}).targets;}catch(err){toast(err.message);return;}
    if(persist(next)){renderGoals();toast('Targets saved ✓');}
  });
  $('period-week').addEventListener('click',()=>{period='week';periodAnchor=localDate();renderProgress();});
  $('period-month').addEventListener('click',()=>{period='month';periodAnchor=localDate();renderProgress();});
  $('period-prev').addEventListener('click',()=>periodOffset(-1));
  $('period-next').addEventListener('click',()=>periodOffset(1));
  $('chart-metric').addEventListener('change',e=>{chartMetric=e.target.value;renderProgress();});
  function download(filename,body,type){const blob=new Blob([body],{type});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);$('data-status').textContent='Backup downloaded. Save it somewhere safe, such as Files or iCloud Drive.';}
  $('export-json').addEventListener('click',()=>download(`pace-backup-${localDate()}.json`,JSON.stringify({app:'Pace',version:2,exportedAt:new Date().toISOString(),...state},null,2),'application/json'));
  function csvCell(v){let value=String(v??'');if(/^[\t\r\n\s]*[=+@-]/.test(value))value="'"+value;return '"'+value.replace(/"/g,'""')+'"';}
  $('export-csv').addEventListener('click',()=>{const cols=['date','steps','calories','protein','water','weight','gym','cardio','walk',...Object.keys(MEASUREMENTS),'notes'];const lines=[cols.join(','),...Object.entries(state.entries).sort(([a],[b])=>a.localeCompare(b)).map(([d,e])=>cols.map(key=>csvCell(key==='date'?d:MEASUREMENTS[key]?e.measurements?.[key]:e[key])).join(','))];download(`pace-entries-${localDate()}.csv`,'\ufeff'+lines.join('\r\n'),'text/csv;charset=utf-8');});
  $('import-json').addEventListener('change',async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;try{if(file.size>5_000_000)throw new Error('Backup file is too large.');const incoming=JSON.parse(await file.text());if(incoming.app!=='Pace'||![1,2].includes(incoming.version))throw new Error('Choose a Pace .json backup (version 1 or 2).');const imported=normalize(incoming);if(!confirm(`Replace all current targets and ${Object.keys(state.entries).length} entries with ${Object.keys(imported.entries).length} entries from this backup? This cannot be undone unless you exported your current data.`))return;if(persist(imported)){$('data-status').textContent='Backup restored successfully.';toast('Backup restored ✓');renderGoals();}}catch(err){$('data-status').textContent=err.message;toast('Could not restore backup.');}});
  renderToday();renderLog();renderGoals();renderProgress();
  if('serviceWorker' in navigator&&location.protocol.startsWith('http'))window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(err=>console.warn('Offline support unavailable',err)));
})();
