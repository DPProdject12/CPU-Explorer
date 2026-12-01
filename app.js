'use strict';
(()=>{
  const $=id=>document.getElementById(id),H=CPUVisual.escape,KEY='cpu-explorer.mx8.v1';
  const state={mode:'explore',view:'package',core:0,selected:'core0',tab:'about',category:'',labels:true,zoom:1,scenario:0,step:-1,playing:false,task:0,draft:[],feedback:null};
  let timer=null;
  let saved={student:'',log:[]};
  let storageOK=true;
  try{
    const data=JSON.parse(localStorage.getItem(KEY));
    if(data&&typeof data==='object'){
      saved.student=typeof data.student==='string'?data.student.slice(0,80):'';
      if(Array.isArray(data.log))saved.log=data.log.filter(r=>r&&LESSONS.tasks.some(t=>t.id===r.id)&&typeof r.ok==='boolean'&&Array.isArray(r.given)&&r.given.every(v=>typeof v==='string')&&typeof r.date==='string'&&Number.isFinite(Date.parse(r.date))).slice(-1000);
    }
  }catch{storageOK=false}
  function save(){try{localStorage.setItem(KEY,JSON.stringify(saved));storageOK=true}catch{storageOK=false}storageStatus()}
  function storageStatus(){$('storage-status').textContent=storageOK?'Результаты сохраняются только в этом браузере. Для переноса сохраните JSON или PDF-отчёт.':'Браузер ограничил локальное хранение. Перед закрытием сохраните JSON или распечатайте отчёт.'}
  const task=()=>LESSONS.tasks[state.task];
  const scenario=()=>LESSONS.scenarios[state.scenario];
  const node=()=>CPU.views[state.view][state.selected];
  const setOn=(selector,attr,value)=>document.querySelectorAll(selector).forEach(b=>{const on=b.dataset[attr]===value;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
  function stop(){clearTimeout(timer);timer=null;state.playing=false;$('play').textContent='▶ Продолжить'}
  function switchView(view,selected){
    state.view=view;state.category='';state.zoom=1;
    state.selected=selected&&CPU.views[view][selected]?selected:(view==='package'?'core'+state.core:'fetch');
    state.tab='about';$('viewport').scrollTop=0;$('viewport').scrollLeft=0;
    populateNodes();paintMap();paintDetail();
  }
  function populateNodes(){
    $('node-picker').innerHTML=Object.values(CPU.views[state.view]).map(n=>`<option value="${n.id}">${H(n.label)}</option>`).join('');
    $('category').innerHTML='<option value="">Все блоки</option>'+Object.entries(CPU.groups).filter(([id])=>Object.values(CPU.views[state.view]).some(n=>n.group===id)).map(([id,g])=>`<option value="${id}">${g.name}</option>`).join('');
    $('legend').innerHTML=Object.entries(CPU.groups).filter(([id])=>Object.values(CPU.views[state.view]).some(n=>n.group===id)).map(([,g])=>`<span><i style="background:${g.color}"></i>${g.name}</span>`).join('');
  }
  function paintMap(){
    let active=null,past=[];
    if(state.mode==='simulate'&&state.step>=0){active=scenario().steps[state.step];past=scenario().steps.slice(0,state.step)}
    const route=state.mode==='practice'&&task().kind==='route'&&task().view===state.view?state.draft:[];
    CPUVisual.render($('diagram'),{...state,active,past,route});
    $('diagram').style.width=(state.zoom*100)+'%';
    $('zoom-reset').textContent=Math.round(state.zoom*100)+'%';
    $('zoom-out').disabled=state.zoom<=1;$('zoom-in').disabled=state.zoom>=2;
    $('package-view').classList.toggle('on',state.view==='package');$('package-view').setAttribute('aria-pressed',state.view==='package');
    $('core-view').classList.toggle('on',state.view==='core');$('core-view').setAttribute('aria-pressed',state.view==='core');
    $('core-picker').value=state.core;$('category').value=state.category;$('node-picker').value=state.selected;
    $('labels').textContent='Подписи: '+(state.labels?'вкл.':'выкл.');$('labels').setAttribute('aria-pressed',state.labels);
    $('map-title').innerHTML=state.view==='package'?'MX-8 <span>/ компоновка процессора</span>':`Core ${state.core} <span>/ внутреннее устройство ядра</span>`;
    $('map-caption').textContent=state.view==='package'?'MX–8 / LOGICAL FLOORPLAN':`CORE ${state.core} / MICROARCHITECTURE`;
    $('map-hint').textContent=state.mode==='practice'&&task().kind!=='quiz'?'Выбирайте ответ прямо на схеме. Подсветка и подписи доступны для изучения; это учебный режим.':'Нажмите на блок, чтобы изучить его. Линии показывают логические связи, а не физическую разводку.';
  }
  function selectNode(id,fromMap=true){
    if(!CPU.views[state.view][id])return;
    state.selected=id;
    if(state.view==='package'&&/^core\d$/.test(id))state.core=Number(id.slice(4));
    if(fromMap&&state.mode==='practice'&&task().view===state.view&&!state.feedback){
      if(task().kind==='find')state.draft=[id];
      else if(task().kind==='route')state.draft.push(id);
      paintExercise();
    }
    paintMap();paintDetail();
  }
  function paintDetail(){
    const n=node(),g=CPU.groups[n.group];
    $('node-title').textContent=n.label;$('node-subtitle').textContent=n.subtitle;
    $('node-meta').innerHTML=`<i style="background:${g.color}"></i>${g.name} <span>/ ${H(n.id.toUpperCase())}</span>`;
    setOn('[data-tab]','tab',state.tab);
    let html='';
    if(state.tab==='about'){
      html=`<p>${H(n.about)}</p><div>${n.tags.map(t=>`<span class="tag">${H(t)}</span>`).join('')}</div>`;
      if(state.view==='package'&&n.id.startsWith('core'))html+='<div class="callout">Раскройте ядро: front-end, переименование, исполнительные устройства и память.</div><button class="primary" data-open-core>Открыть ядро →</button>';
      if(state.view==='core'&&n.id==='outside')html+='<button class="primary" data-open-package>К общему процессору →</button>';
    }else if(state.tab==='facts')html='<ul>'+n.facts.map(f=>`<li>${H(f)}</li>`).join('')+'</ul>';
    else{
      const ids=[...new Set(CPU.edges[state.view].filter(e=>e.includes(n.id)).map(e=>e.find(id=>id!==n.id)))];
      html='<p class="fine">Непосредственные функциональные связи. Это не перечень всех шин и не направленный путь каждой инструкции.</p><div class="link-list">'+ids.map(id=>`<button data-related="${id}">${H(CPU.views[state.view][id].label)}<span>↗</span></button>`).join('')+'</div>';
    }
    $('detail').innerHTML=html;
  }
  function setMode(mode){
    stop();state.mode=mode;state.feedback=null;state.draft=[];
    setOn('[data-mode]','mode',mode);
    $('workspace').hidden=['guide','trainer'].includes(mode);$('guide').hidden=mode!=='guide';$('exercise').hidden=mode!=='practice';$('simulation').hidden=mode!=='simulate';$('trainer').hidden=mode!=='trainer';
    if(mode==='trainer'){renderEmulator();paintMap();paintDetail()}
    else if(mode==='simulate'){state.step=-1;switchView(scenario().view);paintSimulation()}
    else if(mode==='practice'){state.step=-1;switchView(task().view);paintExercise()}
    else{paintMap();paintDetail()}
  }
  function paintSimulation(){
    const sc=scenario(),step=sc.steps[state.step];
    $('scenario').value=state.scenario;
    $('step-track').innerHTML=sc.steps.map((s,i)=>`<button data-step="${i}" class="${i<state.step?'past':i===state.step?'current':''}" aria-label="Шаг ${i+1}: ${H(s.title)}" title="${H(s.title)}" ${i===state.step?'aria-current="step"':''}></button>`).join('');
    $('step-counter').textContent=step?`ШАГ ${state.step+1} / ${sc.steps.length}`:'ГОТОВО К ЗАПУСКУ';
    $('step-title').textContent=step?step.title:sc.label;
    $('step-description').textContent=step?step.text:'Запустите анимацию или проходите события по одному. При промахе кэшей схема автоматически переключится между ядром и процессором.';
    $('play').textContent=state.playing?'Ⅱ Пауза':state.step===sc.steps.length-1?'↺ Повторить':state.step<0?'▶ Запустить':'▶ Продолжить';
    $('step').disabled=state.step>=sc.steps.length-1;
  }
  function goStep(index){
    const sc=scenario();state.step=Math.max(-1,Math.min(index,sc.steps.length-1));
    const current=sc.steps[state.step];
    if(current){if(state.view!==current.view)switchView(current.view,current.node);else state.selected=current.node}
    paintMap();paintDetail();paintSimulation();
  }
  function tick(){
    if(!state.playing)return;
    if(state.step>=scenario().steps.length-1){stop();paintSimulation();return}
    goStep(state.step+1);
    if(state.step>=scenario().steps.length-1){stop();paintSimulation();return}
    timer=setTimeout(tick,Number($('speed').value));
  }
  function paintExercise(){
    const t=task(),kind={find:'ПОИСК УЗЛА',route:'ЛОГИЧЕСКИЙ МАРШРУТ',quiz:'ВОПРОС'}[t.kind];
    let html=`<div class="question-top"><div><div class="question-meta">ЗАДАНИЕ ${state.task+1} / ${LESSONS.tasks.length} · ${kind}</div><h2>${H(t.title)}</h2></div><label>Перейти к заданию<select id="task-picker">${LESSONS.tasks.map((v,i)=>`<option value="${i}" ${i===state.task?'selected':''}>${i+1}. ${H(v.title)}</option>`).join('')}</select></label></div><p>${H(t.question)}</p>`;
    if(t.kind==='quiz')html+='<div class="answers">'+t.options.map((a,i)=>`<button class="answer ${state.draft[0]===String(i)?'chosen':''}" data-answer="${i}" aria-pressed="${state.draft[0]===String(i)}" ${state.feedback?'disabled':''}>${H(a)}</button>`).join('')+'</div>';
    else html+=`<div class="draft" aria-live="polite">${state.draft.length?state.draft.map(id=>H(CPU.views[t.view][id]?.label||id)).join(' → '):'Ответ пока не выбран — нажмите блок на схеме.'}</div>`;
    html+=`<div class="task-actions"><button id="check-answer" class="primary" ${!state.draft.length||state.feedback?'disabled':''}>Проверить</button><button id="undo-answer" ${!state.draft.length||state.feedback?'disabled':''}>Отменить выбор</button><button id="retry-answer" ${state.feedback?'':'hidden'}>Попробовать ещё</button><button id="next-task">Следующее задание →</button></div>`;
    if(state.feedback)html+=`<div class="feedback ${state.feedback.ok?'success':''}" role="status"><b>${state.feedback.ok?'Верно.':'Пока неверно.'}</b> ${H(t.explain)}</div>`;
    $('exercise').innerHTML=html;
  }
  function changeTask(i){state.task=(i+LESSONS.tasks.length)%LESSONS.tasks.length;state.draft=[];state.feedback=null;switchView(task().view);paintExercise()}
  function checkAnswer(){
    if(state.feedback||!state.draft.length)return;
    const t=task(),ok=t.target.length===state.draft.length&&t.target.every((v,i)=>v===state.draft[i]);
    state.feedback={ok};saved.log.push({id:t.id,given:[...state.draft],ok,date:new Date().toISOString()});saved.log=saved.log.slice(-1000);save();paintExercise();paintHistory();
  }
  function givenText(t,given){
    return given.map(id=>t.kind==='quiz'?(t.options[Number(id)]||id):(CPU.views[t.view][id]?.label||id)).join(' → ');
  }
  function paintHistory(){
    const count=new Set(saved.log.filter(r=>r.ok).map(r=>r.id)).size;
    $('progress').textContent=`${count} / ${LESSONS.tasks.length}`;$('progress-bar').style.width=(count/LESSONS.tasks.length*100)+'%';
    if(!saved.log.length){$('history').innerHTML='<p class="empty">Пока нет попыток. Откройте «Практикум» и выполните первое задание.</p>';return}
    $('history').innerHTML='<div class="table-scroll"><table><thead><tr><th>Время</th><th>Задание</th><th>Ваш ответ</th><th>Результат</th></tr></thead><tbody>'+saved.log.slice(-50).reverse().map(r=>{
      const t=LESSONS.tasks.find(t=>t.id===r.id);return `<tr><td>${H(new Date(r.date).toLocaleString('ru-RU'))}</td><td>${H(t.title)}</td><td>${H(givenText(t,r.given))}</td><td><b class="${r.ok?'pass':'fail'}">${r.ok?'Верно':'Неверно'}</b></td></tr>`;
    }).join('')+'</tbody></table></div><p class="fine">Показаны последние 50 попыток. В экспорте и печати — весь сохранённый журнал (до 1000 попыток).</p>';
  }
  function report(){
    const done=new Set(saved.log.filter(r=>r.ok).map(r=>r.id)).size;
    $('print-report').innerHTML=`<p>CPU EXPLORER / MX-8 · УЧЕБНЫЙ ПРАКТИКУМ</p><h1>Атлас процессора</h1><p>Имя: <b>${H(saved.student||'не указано')}</b><br>Дата отчёта: ${H(new Date().toLocaleString('ru-RU'))}<br>Решено уникальных заданий: ${done} из ${LESSONS.tasks.length}. Попыток: ${saved.log.length}.</p><div class="report-note">MX-8 — условная многоядерная модель x86-64, не копия конкретного CPU. Результаты записаны локальным приложением и не являются проверенным экзаменационным сертификатом.</div><h2>Результаты по заданиям</h2><table><thead><tr><th>Задание</th><th>Попытки</th><th>Статус</th></tr></thead><tbody>${LESSONS.tasks.map(t=>{const rows=saved.log.filter(r=>r.id===t.id);return `<tr><td>${H(t.title)}</td><td>${rows.length}</td><td>${rows.some(r=>r.ok)?'Решено':'Не решено'}</td></tr>`}).join('')}</tbody></table><h2>Журнал попыток</h2>${saved.log.length?'<table><thead><tr><th>Время</th><th>Задание / ответ</th><th>Результат</th></tr></thead><tbody>'+saved.log.map(r=>{const t=LESSONS.tasks.find(t=>t.id===r.id);return `<tr><td>${H(new Date(r.date).toLocaleString('ru-RU'))}</td><td>${H(t.title)}<br>${H(givenText(t,r.given))}</td><td>${r.ok?'Верно':'Неверно'}</td></tr>`}).join('')+'</tbody></table>':'<p>Нет попыток.</p>'}`;
    window.print();
  }
  function exportJSON(){
    const blob=new Blob([JSON.stringify({application:'CPU Explorer',model:'MX-8',version:1,exported:new Date().toISOString(),...saved},null,2)],{type:'application/json;charset=utf-8'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='MX8-results.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  const emulator={program:[],pc:0,regs:{R0:0,R1:0,R2:0,R3:0,R4:0,R5:0,R6:0,R7:0},flags:{ZF:0,CF:0,SF:0},memory:{},cache:new Map(),history:[],error:''};
  const emuExample=`MOV R1, 5\nMOV R2, 7\nADD R1, R2\nSTORE R1, [100]\nLOAD R3, [100]\nCMP R3, R2`;
  function parseProgram(text){
    const out=[];
    for(const [lineNo,raw] of text.split(/\r?\n/).entries()){
      const clean=raw.replace(/;.*$/,'').trim();if(!clean)continue;
      const m=clean.match(/^([A-Za-z]+)\s*(.*)$/);if(!m)throw new Error(`Строка ${lineNo+1}: не удалось прочитать команду.`);
      const op=m[1].toUpperCase(),args=m[2].split(',').map(v=>v.trim()).filter(Boolean);
      if(!['MOV','ADD','SUB','MUL','AND','OR','XOR','CMP','LOAD','STORE'].includes(op))throw new Error(`Строка ${lineNo+1}: команда ${op} не поддерживается.`);
      if(['LOAD','STORE'].includes(op)){if(args.length!==2||!/^\[(?:0|[1-9]\d*)\]$/.test(args[1]))throw new Error(`Строка ${lineNo+1}: используйте ${op} Rn, [адрес].`)}else if(args.length!==2)throw new Error(`Строка ${lineNo+1}: нужны два операнда.`);
      const registers=args.filter(a=>/^R[0-7]$/.test(a));if(registers.length!==args.filter(a=>!/^\d+$/.test(a)&&!/^\[(?:0|[1-9]\d*)\]$/.test(a)).length)throw new Error(`Строка ${lineNo+1}: допустимы R0–R7 и целые числа.`);
      if((op==='LOAD'||op==='STORE')&&!/^R[0-7]$/.test(args[0]))throw new Error(`Строка ${lineNo+1}: первый операнд должен быть регистром.`);
      if(op!=='LOAD'&&op!=='STORE'&&(!/^R[0-7]$/.test(args[0])||(!/^R[0-7]$/.test(args[1])&&!/^\d+$/.test(args[1]))))throw new Error(`Строка ${lineNo+1}: используйте регистр и регистр или число.`);
      out.push({op,args,source:clean,line:lineNo+1});
    }return out;
  }
  const valueOf=x=>/^R[0-7]$/.test(x)?emulator.regs[x]:Number(x);
  function resetEmulator(){emulator.program=[];emulator.pc=0;emulator.regs={R0:0,R1:0,R2:0,R3:0,R4:0,R5:0,R6:0,R7:0};emulator.flags={ZF:0,CF:0,SF:0};emulator.memory={};emulator.cache=new Map();emulator.history=[];emulator.error='';renderEmulator()}
  function loadEmulator(){try{emulator.program=parseProgram($('program').value);emulator.pc=0;emulator.history=[];emulator.error='';emulator.regs={R0:0,R1:0,R2:0,R3:0,R4:0,R5:0,R6:0,R7:0};emulator.flags={ZF:0,CF:0,SF:0};emulator.memory={};emulator.cache=new Map();renderEmulator();return true}catch(e){emulator.error=e.message;renderEmulator();return false}}
  function emuStep(){
    if(emulator.error||!emulator.program.length)if(!loadEmulator())return;
    if(emulator.pc>=emulator.program.length){emulator.error='Программа уже завершена.';renderEmulator();return}
    const ins=emulator.program[emulator.pc],old={...emulator.regs},read=[],write=[],events=[];let result;
    const addr=ins.args[1]?.match(/^\[(\d+)\]$/)?.[1];
    try{
      if(['MOV','ADD','SUB','MUL','AND','OR','XOR','CMP'].includes(ins.op)){const a=ins.args[0],b=ins.args[1],left=valueOf(a),right=valueOf(b);read.push(a);if(/^R/.test(b))read.push(b);if(ins.op==='MOV')result=right;if(ins.op==='ADD')result=left+right;if(ins.op==='SUB')result=left-right;if(ins.op==='MUL')result=left*right;if(ins.op==='AND')result=left&right;if(ins.op==='OR')result=left|right;if(ins.op==='XOR')result=left^right;if(ins.op==='CMP')result=left-right;if(ins.op!=='CMP'){emulator.regs[a]=result;write.push(a)}emulator.flags.ZF=Number(result===0);emulator.flags.SF=Number(result<0);emulator.flags.CF=Number(result<0||result>255);events.push(`${ins.op}: ALU`)}
      if(ins.op==='STORE'){const v=valueOf(ins.args[0]);emulator.memory[addr]=v;read.push(ins.args[0]);events.push(`STORE: память [${addr}] ← ${v}`)}
      if(ins.op==='LOAD'){const hit=emulator.cache.has(addr),v=emulator.memory[addr]??0;emulator.cache.set(addr,v);emulator.regs[ins.args[0]]=v;write.push(ins.args[0]);events.push(`LOAD: ${hit?'попадание L1D':'промах L1D → L2 → L3 → RAM'}; ${v} → ${ins.args[0]}`)}
      emulator.history.push({pc:emulator.pc,source:ins.source,reads:read,writes:write,events,old,regs:{...emulator.regs},flags:{...emulator.flags},cache:new Map(emulator.cache)});emulator.pc++;
    }catch(e){emulator.error=`Строка ${ins.line}: ${e.message}`}
    renderEmulator();
  }
  function renderEmulator(){
    const active=emulator.history.at(-1),done=emulator.pc>=emulator.program.length&&emulator.program.length>0;
    $('emu-status').textContent=emulator.error?'ОШИБКА':done?'ЗАВЕРШЕНО':emulator.program.length?`ШАГ ${emulator.pc} / ${emulator.program.length}`:'ГОТОВ';$('emu-status').classList.toggle('error',Boolean(emulator.error));
    const changed=new Set(active?.writes||[]);$('registers').innerHTML=Object.entries(emulator.regs).map(([k,v])=>`<div class="register ${changed.has(k)?'changed':''}"><b>${k}</b><strong>${v}</strong></div>`).join('')+`<div class="flags"><span><b>ZF</b> ${emulator.flags.ZF}</span><span><b>CF</b> ${emulator.flags.CF}</span><span><b>SF</b> ${emulator.flags.SF}</span></div>`;
    const rows=Object.entries(emulator.cache);$('cache-table').innerHTML=rows.length?`<table><thead><tr><th>Адрес</th><th>Значение</th><th>Состояние</th></tr></thead><tbody>${rows.map(([a,v],i)=>`<tr><td>${a}</td><td>${v}</td><td class="cache-hit">L1D / valid</td></tr>`).join('')}</tbody></table>`:'<div class="empty">Кэш L1D пока пуст.</div>';
    $('pipeline').innerHTML=emulator.history.length?emulator.history.map((h,i)=>`<div class="pipeline-item ${i===emulator.history.length-1?'current':''}"><b>ШАГ ${i+1}</b><span>${H(h.source)}</span><small>${H(h.events.join(' · '))}</small></div>`).join(''):'<div class="empty">Выполните программу по шагам, чтобы увидеть последовательность.</div>';
    $('emu-log').innerHTML=(emulator.error?`<p class="bad">${H(emulator.error)}</p>`:emulator.history.slice(-6).map(h=>`<p class="good">${H(h.source)} — ${H(h.events.join('; '))}</p>`).join(''));
  }
  function runEmulator(){if(!emulator.program.length||emulator.error)if(!loadEmulator())return;while(emulator.pc<emulator.program.length)emuStep()}

  function initGuide(){
    $('specifications').innerHTML='<dl class="spec-list">'+CPU.specs.map(([k,v])=>`<div><dt>${H(k)}</dt><dd>${H(v)}</dd></div>`).join('')+'</dl>';
    $('glossary').innerHTML='<dl class="glossary">'+Object.entries(CPU.glossary).map(([k,v])=>`<dt>${H(k)}</dt><dd>${H(v)}</dd>`).join('')+'</dl>';
    $('guide').innerHTML=`<div class="guide-content"><div class="kicker">РУКОВОДСТВО / ГРАНИЦЫ МОДЕЛИ</div><h2>Как читать современный процессор</h2><p>MX-8 — согласованная учебная модель восьмиядерного x86-64 CPU с двумя логическими потоками на ядро. Она сочетает типовые механизмы современных ядер, но не воспроизводит конкретный Intel или AMD.</p><div class="warning"><b>Реалистичная функциональная схема ≠ точный план кристалла.</b> Размеры блоков, число портов, очереди и расположение соединений схематичны. Наличие схемы не означает точность временной модели.</div><h2>Быстрый старт</h2><ol><li>В «Изучении» нажмите на Core 0 и «Открыть ядро». Компоненты доступны также клавишей Tab и Enter.</li><li>Изучите «Назначение», «Связи» и «Нюансы». Используйте фильтр категорий, быстрый переход и масштаб.</li><li>В «Выполнении» выберите сценарий и запустите анимацию либо проходите её пошагово. Полоски под кнопками позволяют вернуться к нужному событию.</li><li>В «Практикуме» найдите блоки, соберите логические маршруты и ответьте на вопросы. Подписи можно отключить для самопроверки.</li><li>Сохраните журнал через JSON или «Печать / PDF-отчёт» → «Сохранить как PDF» в браузере.</li></ol><div class="guide-grid"><article><h3>Системный уровень</h3><p>8 однородных ядер, частные L1/L2, общий L3, абстрактная когерентная сеть и системные контроллеры. DDR5 и PCIe-устройства явно находятся вне процессора. Встроенная графика и конкретные чиплеты не моделируются.</p></article><article><h3>Внутри ядра</h3><p>Front-end получает и декодирует код. Back-end переименовывает регистры, выдаёт готовые µops и исполняет их вне порядка. Завершение по порядку сохраняет точное архитектурное состояние.</p></article><article><h3>Кэши и трансляция</h3><p>L1I хранит инструкции, L1D — данные; L2 и L3 объединённые. TLB хранит адресные трансляции. При попадании в L1 запросу не нужно проходить все следующие уровни.</p></article><article><h3>Несколько потоков</h3><p>SMT делит ресурсы ядра между двумя логическими потоками. Когерентность согласует строки кэша между ядрами, но не заменяет атомарность, блокировки и правила языка программирования.</p></article></div><h2>Почему не показана «единственная правильная цепочка»</h2><p>Современный CPU выполняет множество событий одновременно. Предсказание, TLB и кэши работают с перекрытием; µop cache может обходить декодеры; ROB выделяется до исполнения, а физические регистры читаются и записываются вокруг вычислений. Поэтому стрелки — функциональные связи, а анимация — последовательный рассказ о выбранном сценарии.</p><h2>Что упрощено</h2><ul><li>Нет численной симуляции тактов, реальных размеров буферов, числа портов, задержек и IPC.</li><li>Нет полного набора x86, эмуляции ОС, виртуализации, page walks, прерываний и модели электрических сигналов.</li><li>Не заданы точные правила включения L3, протокол когерентности или физическая топология сети.</li><li>Параметры кэшей, памяти и PCIe — выбранная конфигурация модели, не спецификация существующего изделия.</li><li>16 логических потоков показаны как свойство SMT, а не как 16 независимых анимируемых контекстов.</li></ul><h2>Источники для углублённого изучения</h2><p>Источники ниже помогают изучать общие механизмы; они не подтверждают существование процессора MX-8.</p><ul><li><a href="https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html" target="_blank" rel="noopener noreferrer">Intel® 64 and IA-32 Architectures Software Developer’s Manuals</a> — ISA, память и системная архитектура.</li><li><a href="https://www.intel.com/content/www/us/en/developer/articles/technical/intel64-and-ia32-architectures-optimization.html" target="_blank" rel="noopener noreferrer">Intel® Optimization Reference Manuals</a> — front-end, выполнение и кэширование.</li><li><a href="https://docs.amd.com/" target="_blank" rel="noopener noreferrer">AMD Technical Documentation</a> — AMD64 Architecture Programmer’s Manual и руководства по оптимизации.</li><li><a href="https://www.agner.org/optimize/" target="_blank" rel="noopener noreferrer">Agner Fog: Optimization manuals</a> — микроархитектуры, задержки и пропускная способность инструкций.</li></ul><p class="fine">Внешние ссылки требуют интернета. Сам атлас и все задания работают автономно.</p></div>`;
  }
  $('core-picker').innerHTML=Array.from({length:8},(_,i)=>`<option value="${i}">${i}</option>`).join('');
  $('scenario').innerHTML=LESSONS.scenarios.map((s,i)=>`<option value="${i}">${H(s.label)}</option>`).join('');
  $('student').value=saved.student;
  document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.mode)));
  document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{state.tab=b.dataset.tab;paintDetail()}));
  $('diagram').addEventListener('click',e=>{const el=e.target.closest('[data-node]');if(el)selectNode(el.dataset.node)});
  $('diagram').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){const el=e.target.closest('[data-node]');if(el){e.preventDefault();const id=el.dataset.node;selectNode(id);$('diagram').querySelector(`[data-node="${id}"]`)?.focus()}}});
  $('detail').addEventListener('click',e=>{if(e.target.closest('[data-open-core]')){stop();switchView('core')}
    else if(e.target.closest('[data-open-package]')){stop();switchView('package')}
    else{const b=e.target.closest('[data-related]');if(b)selectNode(b.dataset.related,false)}});
  $('package-view').onclick=()=>{stop();switchView('package');if(state.mode==='simulate')paintSimulation()};
  $('core-view').onclick=()=>{stop();switchView('core');if(state.mode==='simulate')paintSimulation()};
  $('core-picker').onchange=e=>{stop();state.core=Number(e.target.value);switchView(state.view,state.view==='package'?'core'+state.core:state.selected)};
  $('node-picker').onchange=e=>selectNode(e.target.value);
  $('category').onchange=e=>{state.category=e.target.value;paintMap()};
  $('labels').onclick=()=>{state.labels=!state.labels;paintMap()};
  $('zoom-in').onclick=()=>{state.zoom=Math.min(2,state.zoom+.25);paintMap()};
  $('zoom-out').onclick=()=>{state.zoom=Math.max(1,state.zoom-.25);paintMap()};
  $('zoom-reset').onclick=()=>{state.zoom=1;paintMap()};
  $('scenario').onchange=e=>{stop();state.scenario=Number(e.target.value);state.step=-1;switchView(scenario().view);paintSimulation()};
  $('play').onclick=()=>{if(state.playing){stop();paintSimulation();return}if(state.step>=scenario().steps.length-1)state.step=-1;state.playing=true;tick()};
  $('step').onclick=()=>{stop();goStep(state.step+1)};
  $('restart').onclick=()=>{stop();state.step=-1;switchView(scenario().view);paintSimulation()};
  $('step-track').onclick=e=>{const b=e.target.closest('[data-step]');if(b){stop();goStep(Number(b.dataset.step))}};
  $('speed').onchange=()=>{if(state.playing){clearTimeout(timer);timer=setTimeout(tick,Number($('speed').value))}};
  $('exercise').addEventListener('change',e=>{if(e.target.id==='task-picker')changeTask(Number(e.target.value))});
  $('exercise').addEventListener('click',e=>{
    const a=e.target.closest('[data-answer]');if(a&&!state.feedback){state.draft=[a.dataset.answer];paintExercise();return}
    const b=e.target.closest('button');if(!b)return;
    if(b.id==='check-answer')checkAnswer();
    if(b.id==='undo-answer'){state.draft.pop();paintExercise();paintMap()}
    if(b.id==='retry-answer'){state.draft=[];state.feedback=null;paintExercise();paintMap()}
    if(b.id==='next-task')changeTask(state.task+1);
  });
  $('student').addEventListener('input',e=>{saved.student=e.target.value;save()});
  $('reset').onclick=()=>{if(confirm('Удалить все результаты практикума и имя в этом браузере?')){saved={student:'',log:[]};$('student').value='';state.draft=[];state.feedback=null;save();paintHistory();if(state.mode==='practice')paintExercise();paintMap()}};
  $('export').onclick=exportJSON;$('report').onclick=report;
  document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();paintSimulation()}});
  $('emu-run').onclick=runEmulator;
  $('emu-step').onclick=emuStep;
  $('emu-reset').onclick=resetEmulator;
  $('emu-example').onclick=()=>{$('program').value=emuExample;resetEmulator()};
  $('program').addEventListener('input',()=>{if(emulator.error)resetEmulator()});
  initGuide();populateNodes();paintMap();paintDetail();paintSimulation();paintHistory();storageStatus();renderEmulator();

})();
