import {createContext, useContext, useEffect, useRef, useState, type ReactNode} from 'react';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import installStyles from './InstallOffer.module.css';
import noticeStyles from './PwaNotice.module.css';

type InstallPrompt = Event & {prompt(): Promise<void>; userChoice: Promise<{outcome:string}>};
type OfflineStatus = {ready:boolean; bytes:number; files:number; version:string; updateProtocol?:number};
type Reply = {type:string; ready?:boolean; bytes?:number; files?:number; version?:string; done?:number; total?:number; message?:string; updateProtocol?:number};
type InstallMethod = 'native'|'ios'|'mac'|'browser'|null;
type PwaState = {
  installMethod:InstallMethod;
  installOfferOpen:boolean; openInstallOffer:()=>void; dismissInstallOffer:()=>void;
  installed:boolean; canInstall:boolean; online:boolean; supported:boolean;
  status:OfflineStatus|null; busy:boolean; progress:string; downloaded:{done:number;total:number}|null; error:string;
  install:()=>Promise<void>; download:()=>void; remove:()=>void;
};
const PwaContext=createContext<PwaState|null>(null);
export const useAcademyPwa=()=>useContext(PwaContext);


function InstallOffer(){
  const {siteConfig:{title}}=useDocusaurusContext();
  const pwa=useAcademyPwa();
  const dialog=useRef<HTMLDialogElement>(null);
  const open=Boolean(pwa?.installOfferOpen);
  useEffect(()=>{
    const node=dialog.current;
    if(!node)return;
    if(open&&!node.open)node.showModal();
    else if(!open&&node.open)node.close();
    return ()=>{if(node.open)node.close();};
  },[open]);
  if(!pwa)return null;
  return <dialog ref={dialog} className={`academy-install-dialog ${installStyles.dialog}`} aria-labelledby="academy-install-title"
    onCancel={event=>{event.preventDefault();pwa.dismissInstallOffer();}}
    onClick={event=>{if(event.target===event.currentTarget)pwa.dismissInstallOffer();}}>
    <div className={`academy-install-panel ${installStyles.panel}`}>
      <button type="button" className={`academy-install-close ${installStyles.close}`} aria-label="Закрыть" onClick={pwa.dismissInstallOffer}>×</button>
      <h2 id="academy-install-title">Установить {title}</h2>
      <p>Открывайте Академию как отдельное приложение прямо с рабочего экрана.</p>
      {pwa.installMethod==='ios'&&<p>В Safari нажмите «Поделиться», затем «На экран Домой» и «Добавить».</p>}
      {pwa.installMethod==='browser'&&<p>Откройте меню браузера и выберите установку приложения или добавление на главный экран, если этот пункт доступен.</p>}
      {pwa.installMethod==='mac'&&<p>В Safari откройте меню «Файл» → «Добавить в Dock».</p>}
      {pwa.installMethod==='native'&&<button type="button" className="button button--primary button--block" onClick={()=>void pwa.install()}>Установить приложение</button>}
      <button type="button" className="button button--secondary button--block" onClick={pwa.dismissInstallOffer}>{pwa.installMethod==='native'?'Не сейчас':'Закрыть'}</button>
    </div>
  </dialog>;
}

export default function Root({children}:{children:ReactNode}){
  const {siteConfig:{baseUrl}}=useDocusaurusContext();
  const [installed,setInstalled]=useState(false),[online,setOnline]=useState(true),[supported,setSupported]=useState(false);
  const [installOfferOpen,setInstallOfferOpen]=useState(false);
  const offerShown=useRef(false);
  const [manualMethod,setManualMethod]=useState<InstallMethod>(null);
  const [prompt,setPrompt]=useState<InstallPrompt|null>(null),[status,setStatus]=useState<OfflineStatus|null>(null);
  const [waiting,setWaiting]=useState<ServiceWorker|null>(null),[busy,setBusy]=useState(false);
  const [updating,setUpdating]=useState(false),[updateError,setUpdateError]=useState('');
  const [progress,setProgress]=useState(''),[error,setError]=useState('');
  const [downloaded,setDownloaded]=useState<{done:number;total:number}|null>(null);
  const registration=useRef<ServiceWorkerRegistration|null>(null);
  const channels=useRef(new Set<MessagePort>());
  const send=(type:string,receive:(reply:Reply)=>void)=>{
    const worker=registration.current?.active;
    if(!worker){setError('Офлайн-режим ещё не готов.');return false;}
    const channel=new MessageChannel();channels.current.add(channel.port1);
    channel.port1.onmessage=(event:MessageEvent<Reply>)=>{
      receive(event.data);
      if(event.data.type!=='progress'){channel.port1.close();channels.current.delete(channel.port1);}
    };
    try{worker.postMessage({type},[channel.port2]);return true;}
    catch{channel.port1.close();channel.port2.close();channels.current.delete(channel.port1);setError('Не удалось связаться с офлайн-режимом. Повторите попытку.');return false;}
  };
  const refresh=()=>send('STATUS',reply=>{
    if(reply.type==='status')setStatus({ready:Boolean(reply.ready),bytes:reply.bytes??0,files:reply.files??0,version:reply.version??'',updateProtocol:reply.updateProtocol});
  });
  useEffect(()=>{
    const mode=window.matchMedia('(display-mode: standalone)');
    const syncMode=()=>setInstalled(mode.matches||Boolean((navigator as Navigator & {standalone?:boolean}).standalone));
    const syncOnline=()=>setOnline(navigator.onLine);
    const onPrompt=(event:Event)=>{event.preventDefault();setManualMethod(previous=>previous??'browser');setPrompt(event as InstallPrompt);};
    const onInstalled=()=>{setPrompt(null);setInstalled(true);};
    syncMode();syncOnline();
    const ua=navigator.userAgent;
    const ios=/iPad|iPhone|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    const macSafari=/Macintosh/.test(ua)&&/Safari/.test(ua)&&!/Chrome|Chromium|Edg|OPR|Firefox/.test(ua);
    if(window.isSecureContext)setManualMethod(ios?'ios':macSafari?'mac':null);
    mode.addEventListener('change',syncMode);
    window.addEventListener('online',syncOnline);window.addEventListener('offline',syncOnline);
    window.addEventListener('beforeinstallprompt',onPrompt);window.addEventListener('appinstalled',onInstalled);
    const serviceWorker=navigator.serviceWorker;
    let disposed=false,reg:ServiceWorkerRegistration|undefined;
    let hadController=Boolean(serviceWorker?.controller);
    const onController=()=>{if(hadController){window.location.reload();return;}hadController=true;refresh();};
    const onVisibility=()=>{
      if(document.visibilityState!=='visible')return;
      if(reg?.active)refresh();
      if(navigator.onLine)void reg?.update().catch(()=>{});
    };
    const watch=()=>{
      if(!reg||disposed)return;
      if(reg.waiting&&serviceWorker.controller)setWaiting(reg.waiting);
      const candidate=reg.installing;
      candidate?.addEventListener('statechange',()=>{if(!disposed&&candidate.state==='installed'&&serviceWorker.controller)setWaiting(candidate);});
    };
    if(process.env.NODE_ENV==='production'&&serviceWorker&&window.isSecureContext){
      setSupported(true);
      serviceWorker.addEventListener('controllerchange',onController);
      document.addEventListener('visibilitychange',onVisibility);
      void (async()=>{
        const existing=await serviceWorker.getRegistration(baseUrl);
        if(existing?.scope===new URL(baseUrl,window.location.origin).href){
          if(navigator.onLine)void existing.update().catch(()=>{});
          return existing;
        }
        return serviceWorker.register(baseUrl+'academy-sw.js',{scope:baseUrl,updateViaCache:'none'});
      })().then(async result=>{
        if(disposed)return;reg=result;registration.current=result;
        reg.addEventListener('updatefound',watch);watch();
        await serviceWorker.ready;
        if(!disposed)refresh();
      }).catch(()=>{if(!disposed)setError('Не удалось запустить офлайн-режим. Проверьте настройки браузера.');});
    }
    return ()=>{
      disposed=true;mode.removeEventListener('change',syncMode);
      window.removeEventListener('online',syncOnline);window.removeEventListener('offline',syncOnline);
      window.removeEventListener('beforeinstallprompt',onPrompt);window.removeEventListener('appinstalled',onInstalled);
      serviceWorker?.removeEventListener('controllerchange',onController);
      document.removeEventListener('visibilitychange',onVisibility);reg?.removeEventListener('updatefound',watch);
      for(const port of channels.current)port.close();channels.current.clear();
    };
  // baseUrl is fixed for the lifetime of this application.
  },[baseUrl]);
  const installMethod:InstallMethod=installed?null:prompt?'native':manualMethod;
  const dismissInstallOffer=()=>{
    setInstallOfferOpen(false);
    offerShown.current=true;
    try{localStorage.setItem('academy:pwa:offer-dismissed',String(Date.now()));}catch{/* Storage may be disabled. */}
  };
  useEffect(()=>{
    if(!installMethod||!online||offerShown.current||process.env.NODE_ENV!=='production')return;
    try{const dismissed=Number(localStorage.getItem('academy:pwa:offer-dismissed')||0);if(dismissed>0&&Date.now()-dismissed<30*24*60*60*1000)return;}catch{/* Storage may be disabled. */}
    const timer=window.setTimeout(()=>{
      if(offerShown.current||document.visibilityState!=='visible'||document.querySelector('dialog[open], [aria-modal="true"]'))return;
      offerShown.current=true;setInstallOfferOpen(true);
    },3000);
    return ()=>window.clearTimeout(timer);
  },[installMethod,online]);
  useEffect(()=>{if(installed)setInstallOfferOpen(false);},[installed]);
  const install=async()=>{
    if(!prompt)return;
    try{await prompt.prompt();const choice=await prompt.userChoice;if(choice.outcome==='accepted'){setInstalled(true);setInstallOfferOpen(false);}else dismissInstallOffer();}
    catch{setError('Откройте меню браузера, чтобы установить приложение.');}
    finally{setPrompt(null);}
  };
  useEffect(()=>{
    if(!updating)return;
    const timer=window.setTimeout(()=>{setUpdating(false);setUpdateError('Обновление не подтверждено. Перезагрузите страницу при наличии сети.');},30000);
    return ()=>window.clearTimeout(timer);
  },[updating]);
  const requestUpdate=()=>{
    if(!waiting||!online||busy||updating||!status)return;
    setUpdateError('');setUpdating(true);
    if(status.updateProtocol===2){
      if(!send('REQUEST_UPDATE',reply=>{
        if(reply.type!=='updating'){setUpdating(false);setUpdateError(reply.message??'Не удалось начать обновление.');}
      })){setUpdating(false);setUpdateError('Не удалось связаться с текущей версией.');}
    }else{
      // Older active workers do not know REQUEST_UPDATE. Retain the old
      // explicit activation path during the first upgrade to this protocol.
      try{waiting.postMessage({type:'ACTIVATE_UPDATE'});}
      catch{setUpdating(false);setUpdateError('Не удалось начать обновление.');}
    }
  };
  const action=(type:'DOWNLOAD'|'REMOVE')=>{
    if(busy||updating)return;
    setError('');setDownloaded(null);setBusy(true);setProgress(type==='DOWNLOAD'?'Подготовка загрузки…':'Удаление…');
    if(!send(type,reply=>{
      if(reply.type==='progress'){setProgress('Сохранено '+reply.done+' / '+reply.total+' файлов');setDownloaded({done:reply.done??0,total:reply.total??1});return;}
      setBusy(false);setProgress('');setDownloaded(null);
      if(reply.type==='error')setError(reply.message??'Операция не завершена.');
      refresh();
    })){setBusy(false);setProgress('');}
  };
  return <PwaContext.Provider value={{installed,online,installMethod,installOfferOpen:installOfferOpen&&!!installMethod,openInstallOffer:()=>{offerShown.current=true;setInstallOfferOpen(true);},dismissInstallOffer,canInstall:!!prompt,supported,status,busy:busy||updating,progress,downloaded,error,install,download:()=>action('DOWNLOAD'),remove:()=>action('REMOVE')}}>
    {(!online||waiting)&&<aside className={`academy-pwa-notice ${noticeStyles.notice}`} aria-label="Состояние приложения">
      {!online&&<span role="status">Нет соединения. {status?.ready?'Сохранённая версия Академии доступна.':'Доступны только уже открытые материалы в этом окне.'}</span>}
      {waiting&&<div><span>Доступна новая версия. После обновления офлайн-пакет нужно загрузить заново.</span> <button type="button" className="button button--primary button--sm" disabled={busy||updating||!online||!status} onClick={requestUpdate}>{updating?'Обновление…':'Обновить приложение'}</button>{updateError&&<p role="alert">{updateError}</p>}</div>}
    </aside>}
    {children}
    <InstallOffer/>
  </PwaContext.Provider>;
}
