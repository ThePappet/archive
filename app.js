(() => {
  'use strict';
  const app=document.querySelector('#app'),config=window.ARCHIVE_CONFIG;
  let role='user',currentViewer=null,entering=false;
  const icon=name=>`<svg class="icon" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
  const session=text=>document.querySelector('#session-state').textContent=text;
  function dispose(){if(currentViewer){currentViewer.dispose();currentViewer=null;}}
  function login(){
    dispose();session('НЕ ОТКРЫТ');document.title='Архив';
    app.innerHTML=`<section class="login" aria-label="Вход">
      <img class="globe" src="./assets/globe.svg" alt="">
      <div class="profiles" role="group" aria-label="Пользователь">
        <button class="account" data-role="user" aria-pressed="true">USER</button>
        <button class="account" data-role="admin" aria-pressed="false">ADMIN</button>
      </div>
      <form id="login-form">
        <div class="prompt">
          <input id="password" type="password" aria-label="Пароль" placeholder="Пароль" required autocomplete="off" aria-describedby="login-error">
          <button type="submit" aria-label="Войти" title="Войти">↵</button>
        </div>
        <div id="login-error" class="form-message" role="status"></div>
      </form>
    </section>`;
    const password=document.querySelector('#password');
    const error=document.querySelector('#login-error');
    const accounts=app.querySelectorAll('.account');
    function choose(next){
      if(next!==role) password.value='';
      role=next;
      accounts.forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.role===role)));
      error.textContent='';
      password.focus();
    }
    accounts.forEach(el=>el.onclick=()=>choose(el.dataset.role));
    choose(role);
    password.addEventListener('input',()=>{error.textContent='';});
    document.querySelector('#login-form').onsubmit=e=>{
      e.preventDefault();
      const expected=role==='user'?config.userPassword:config.adminPassword;
      const normalize=value=>value.trim().toLocaleUpperCase('ru-RU').replaceAll('Ё','Е');
      if(normalize(password.value)===normalize(expected)){
        enterAccount();
      }else{
        error.textContent='Неверный пароль';
        error.classList.add('error');
        password.select();
      }
    };
  }
  async function enterAccount(){
    if(entering)return;
    entering=true;
    const selectedRole=role;app.inert=true;
    const loading=document.createElement('section');
    loading.className='session-loading';loading.setAttribute('aria-label','Загрузка архива');
    loading.innerHTML=`<div class="boot-terminal"><div class="boot-top"><span>АРХИВ</span><span>${selectedRole.toUpperCase()}</span></div><div class="boot-symbol" aria-hidden="true">▥</div><div class="boot-caption" role="status">ОТКРЫТИЕ СЕАНСА</div><div class="boot-track"><i></i></div><div class="boot-bottom">ПТ–02 <span>●</span></div></div>`;
    document.body.append(loading);
    const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    try{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      loading.classList.add('working');
      await pause(reduced?160:720);
      selectedRole==='user'?documents():storage();
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      loading.classList.add('ready');
      loading.querySelector('.boot-caption').textContent='СЕАНС ОТКРЫТ';
      await pause(reduced?80:280);
      loading.classList.add('leaving');
      await pause(reduced?0:280);
    }finally{loading.remove();app.inert=false;entering=false;app.querySelector('canvas, .entry, button')?.focus({preventScroll:true});}
  }
  const $=id=>document.getElementById(id);
  const folder=(name,items)=>({name,items});
  const doc=(name,title,body)=>({name:name+'.txt',title,body});
  const photo=(name,frame,serial)=>({name:name+'.jpg',frame,serial});
  const root=folder('Архив',[
    folder('Входящие',[
      doc('Акт ПТ-02','Акт передачи',`<p>Номер записи на футляре кассеты стёрт.</p>
      <p>Восстановить по четырём снимкам. С каждого штампа взять <b>последнюю цифру</b>.</p>
      <div class="memo">Порядок — в журнале смены.</div>
      <p>Для поиска запустить «Каталог.exe» в корне архива.</p>`),
      doc('Заявка','Заявка на ремонт','<p>Заменить лампу у входа в аппаратную. После прогрева мигает.</p><div class="memo">Проверено. Это индикатор связи.</div>')
    ]),
    folder('Фототека',[
      folder('Побережье',[photo('Причал',2,'204'),photo('Мачта',0,'731')]),
      folder('Аппаратная',[photo('Лента',3,'956'),photo('Приёмник',1,'428')])
    ]),
    folder('Смены',[
      doc('Журнал смены','Журнал смены',`<p>31 декабря · контрольный обход</p>
      <table><tbody>${[['08:10','Мачта'],['08:30','Приёмник'],['08:45','Причал'],['09:20','Лента']].map(([time,name])=>`<tr><td>${time}</td><td>${name}</td></tr>`).join('')}</tbody></table>
      <div class="memo">Снимки подшить по времени обхода.</div>`),
      doc('Дежурному','Сдача смены','<p>Ключ от аппаратной вернуть на крючок. Ленту оставить на катушке.</p><p>В полночь сверить часы.</p>')
    ]),
    folder('Справочники',[
      doc('Азбука Морзе','Азбука Морзе',`<p>Короткий сигнал — точка, длинный — тире.<br>Пауза разделяет буквы.</p>
        <div class="morse">${[
          'А .-', 'Б -...', 'В .--', 'Г --.', 'Д -..', 'Е/Ё .', 'Ж ...-', 'З --..',
          'И ..', 'Й .---', 'К -.-', 'Л .-..', 'М --', 'Н -.', 'О ---', 'П .--.',
          'Р .-.', 'С ...', 'Т -', 'У ..-', 'Ф ..-.', 'Х ....', 'Ц -.-.', 'Ч ---.',
          'Ш ----', 'Щ --.-', 'Ъ --.--', 'Ы -.--', 'Ь -..-', 'Э ..-..', 'Ю ..--', 'Я .-.-'
        ].map(pair=>{
          const [letter,code]=pair.split(' ');
          return `<div><b>${letter}</b><span>${code.replaceAll('.','·').replaceAll('-','—')}</span></div>`;
        }).join('')}</div>`),
      doc('Регламент выдачи','Регламент ПТ-02',`<p>Контейнер открывается после снятия четырёх независимых блокировок. Детали нажимаются прямо на корпусе; зелёная лампа подтверждает решение.</p><p><b>Код:</b> ● — верная цифра на своём месте; ○ — верная цифра на другой позиции; × — ни одной верной цифры. Число знаков — точное число совпадений. Остальные цифры этой строки в код не входят.</p><p><b>Цепь:</b> соединить светящийся вход с выходом. Не обязательно подключать все контакты.</p><p><b>Кольца:</b> совместить три риски с верхней меткой. Механизмы связаны: одно кольцо поворачивает и соседнее.</p><p><b>Панель:</b> зажечь все девять ячеек. Кнопка переключает себя и соседей сверху, снизу, слева и справа.</p><div class="memo">После четырёх зелёных ламп повернуть вентиль. Вложение внутри контейнера открыть нажатием.</div>`),
      doc('Опись','Опись ПТ-02','<p>1 акт передачи<br>1 журнал смены<br>4 контрольных снимка<br>1 аудиокассета</p><div class="memo">Вложение к акту выдаётся по номеру.</div>')
    ]),
    {name:'Каталог.exe',program:true}
  ]);
  let path, history, position, selected, draft;
  function documents(){
    path=[root]; history=[path]; position=0; draft='';
    browse();
  }
  function navigate(next){
    path=next;
    history.splice(++position,Infinity,path);
    browse();
  }
  function browse(focusItem=null){
    session('USER');
    const here=path.at(-1);
    const kind=f=>f.items?'folder':f.program?'catalog':'file';
    document.title=here.name+' — Проводник';
    selected=focusItem;
    app.innerHTML=`<section class="explorer">
      <header><span>${icon('folder')} Проводник</span><button id="logout">Выйти</button></header>
      <nav class="tools">
        <button id="back" aria-label="Назад">←</button><button id="forward" aria-label="Вперёд">→</button><button id="up" aria-label="Вверх">↑</button>
        <div class="crumbs">${path.map((f,i)=>`<button data-path="${i}">${f.name}</button>`).join('<i>/</i>')}</div>
      </nav>
      <div class="directory">${here.items.map((f,i)=>`<button class="entry" data-index="${i}" aria-pressed="${f===selected}">
        ${f.serial?`<span class="thumb shot frame${f.frame}"></span>`:icon(kind(f))}
        <span>${f.name}</span></button>`).join('')}</div>
      <footer><span id="selection">${selected?.name||'Объектов — '+here.items.length}</span><button id="open">Открыть ↵</button></footer>
    </section>`;
    $('logout').onclick=login;
    $('back').disabled=position===0;
    $('forward').disabled=position===history.length-1;
    $('up').disabled=path.length===1;
    $('back').onclick=()=>{path=history[--position];browse();};
    $('forward').onclick=()=>{path=history[++position];browse();};
    $('up').onclick=()=>navigate(path.slice(0,-1));
    app.querySelectorAll('[data-path]').forEach(b=>b.onclick=()=>navigate(path.slice(0,+b.dataset.path+1)));
    const entries=app.querySelectorAll('[data-index]');
    $('open').disabled=!selected;
    $('open').onclick=()=>selected&&openItem(selected);
    entries.forEach((b,i)=>{
      const f=here.items[i];
      if(f===selected)b.focus();
      b.onclick=e=>{
        selected=f;
        entries.forEach(other=>other.setAttribute('aria-pressed',String(other===b)));
        $('selection').textContent=f.name;
        $('open').disabled=false;
        if(e.detail===0)openItem(f);
      };
      b.ondblclick=()=>openItem(f);
    });
  }
  function openItem(f){
    if(f.items)return navigate([...path,f]);
    document.title=f.name;
    if(f.program)return catalogWindow(f);
    app.innerHTML=`<section class="reader">
      <div class="strip"><span>${f.name}</span><button id="close">Закрыть ×</button></div>
      <article class="sheet ${f.serial?'print':'paper'}" id="sheet">
        ${f.serial?`<div role="img" aria-label="${f.name}" class="shot frame${f.frame}"></div><div class="caption">${f.name.slice(0,-4)} <b>П–${f.serial}</b></div>`:
          `<div class="letterhead">ОТДЕЛ УЧЁТА <span>31 XII</span></div><h2>${f.title}</h2>${f.body}`}
      </article>
    </section>`;
    const sheet=$('sheet');
    $('close').onclick=()=>browse(f);
    $('close').focus();
    if(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
      app.querySelector('.reader').onpointermove=e=>{
        if(e.pointerType==='touch')return;
        const rect=e.currentTarget.getBoundingClientRect();
        sheet.style.transform='rotateX('+((.5-(e.clientY-rect.top)/rect.height)*5)+'deg) rotateY('+(((e.clientX-rect.left)/rect.width-.5)*7)+'deg)';
      };
      app.querySelector('.reader').onpointerleave=()=>sheet.style.transform='';
    }
  }
  function catalogWindow(f){
    app.innerHTML=`<section class="xp" aria-label="Каталог звукозаписей">
      <header><span>${icon('catalog')}Каталог звукозаписей</span><button id="close" aria-label="Закрыть" title="Закрыть">×</button></header>
      <div class="panel">
        <form id="record-form">
          <label for="record-code">Номер записи</label>
          <input id="record-code" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" placeholder="0000" autocomplete="off" required>
          <button>Найти</button>
        </form>
        <article id="result" hidden>
          <h2>Контрольная запись связи</h2>
          <div class="catalog-meta">31 декабря · Кассета К–17 · Сторона Б</div>
          <p>После проверки приёмника дежурный записал пять групп сигналов. В журнале стоит пометка «Ключ ADMIN».</p><p class="catalog-instruction">Расшифровка — по азбуке Морзе в «Справочниках». Там же лежит регламент выдачи. Получив ключ, выйдите из USER и войдите в ADMIN.</p>
          <div id="media"></div>
        </article>
      </div>
      <div id="record-message" role="status"></div>
    </section>`;
    const stopTape=()=>{const video=$('tape-video');if(video)video.pause();};
    $('close').onclick=()=>{stopTape();browse(f);};
    const input=$('record-code'),msg=$('record-message'),result=$('result');
    input.value=draft;
    input.focus();
    input.select();
    msg.textContent='Готово';
    input.oninput=()=>{
      stopTape();
      draft=input.value;
      result.hidden=true;
      msg.textContent='Готово';
    };
    $('record-form').onsubmit=e=>{
      e.preventDefault();
      stopTape();
      draft=input.value.trim();
      result.hidden=draft!==config.transferCode;
      if(result.hidden){
        msg.textContent='Запись не найдена';
        input.select();
        return;
      }
      msg.textContent='Запись № '+draft;
      const media=$('media');
      media.innerHTML=`<div class="tape-player">
        <div class="tape-label"><span class="tape-led"></span> АРХИВНАЯ ВИДЕОКОПИЯ <span>К–17 / Б</span></div>
        <video id="tape-video" controls playsinline preload="metadata" src="./assets/cassette.mp4" aria-label="Контрольная запись связи"></video>
        <div class="tape-controls"><button id="tape-play" type="button">▶ Смотреть запись</button><button id="tape-rewind" type="button">↶ В начало</button><span id="tape-time">00:00 / 00:44</span></div>
        <div class="tape-foot">31 XII · ОТДЕЛ УЧЁТА <span>МОНО / АНАЛОГОВЫЙ НОСИТЕЛЬ</span></div>
      </div>`;
      const video=$('tape-video'), play=$('tape-play'), timeLabel=$('tape-time');
      play.onclick=()=>{if(video.paused)video.play().catch(()=>{play.textContent='▶ Повторить запуск';});else video.pause();};
      $('tape-rewind').onclick=()=>{video.currentTime=0;};
      video.onplay=()=>{play.textContent='Ⅱ Пауза';};
      video.onpause=()=>{play.textContent='▶ Продолжить';};
      video.onended=()=>{play.textContent='↶ Смотреть снова';};
      const stamp=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(Math.floor(n%60)).padStart(2,'0');
      video.ontimeupdate=()=>{if(video.isConnected&&timeLabel.isConnected)timeLabel.textContent=stamp(video.currentTime)+' / '+stamp(Number.isFinite(video.duration)?video.duration:44);};
      video.onerror=()=>{play.textContent='Видео недоступно';};
    };
  }
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&$('close'))$('close').onclick();
    if(e.key==='Backspace'&&$('up')&&!$('up').disabled){e.preventDefault();$('up').onclick();}
  });
  function storage(){
    dispose();session("ADMIN");document.title="ПТ–02 / Контейнер";
    currentViewer=new window.ArchiveBox(app,showLighthouse);
  }
  function showLighthouse(viewer){
    session('ADMIN');document.title='02 / Маяк';
    const overlay=document.createElement('section');overlay.className='vault collection-overlay';
    overlay.setAttribute('aria-label','Коллекция объектов');
    overlay.innerHTML=`<header><span>${icon('cube')} Коллекция</span><button id="logout">Выйти</button></header>
      <div class="collection-reticle" aria-hidden="true"><div class="scale"></div></div>
      <div class="legend"><b>02</b>Маяк</div><span id="zoom-level">100%</span>
      <div id="collection-message" role="status" aria-live="polite"></div>
      <footer><div class="collection-strip" aria-label="Объекты коллекции">${Array.from({length:8},(_,i)=>{const n=String(i+1).padStart(2,'0');return `<button data-object="${n}" ${n==='02'?'aria-current="true"':''} aria-label="Объект ${n}${n==='02'?', открыт':', доступ закрыт'}">${n}</button>`;}).join('')}</div>
      <div class="viewer-controls"><button id="auto-rotate" aria-pressed="false">Вращать</button><button id="wireframe" aria-pressed="false">Каркас</button><button id="reset-view">Сброс</button></div></footer>`;
    app.querySelector('.mechanical-stage').append(overlay);
    viewer.collectionOverlay=overlay;
    $('logout').onclick=login;
    overlay.querySelectorAll('[data-object]').forEach(button=>button.onclick=()=>{
      const n=button.dataset.object;
      clearTimeout(viewer.collectionMessageTimer);
      const message=$('collection-message');if(n==='02'){message.classList.remove('visible');message.textContent='';return;}message.textContent=`Объект ${n} · доступ закрыт`;
      message.classList.add('visible');
      viewer.collectionMessageTimer=setTimeout(()=>{message.classList.remove('visible');message.textContent='';},2800);
    });
    $('reset-view').onclick=()=>viewer.resetCollection();
    $('auto-rotate').onclick=e=>{viewer.autoRotate=!viewer.autoRotate;e.currentTarget.setAttribute('aria-pressed',String(viewer.autoRotate));};
    $('wireframe').onclick=e=>{viewer.setWireframe(!viewer.wireframe);e.currentTarget.setAttribute('aria-pressed',String(viewer.wireframe));};
    viewer.onCollectionZoom=value=>{$('zoom-level').textContent=value+'%';};
    requestAnimationFrame(()=>overlay.classList.add('visible'));
  }

  login();
})();
