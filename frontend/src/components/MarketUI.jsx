import {useCallback,useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import Navbar from './Navbar'
import {message} from '../services/marketApi'
import '../pages/Marketplace.css'
export function useLoad(loader){
  const [state,setState]=useState({loading:true,error:'',data:null})
  const [version,setVersion]=useState(0)
  const reload=useCallback(()=>setVersion(v=>v+1),[])
  useEffect(()=>{let active=true;setState(s=>({...s,loading:true,error:''}));Promise.resolve().then(loader).then(data=>{if(active)setState({loading:false,error:'',data})}).catch(e=>{if(active)setState({loading:false,error:message(e),data:null})});return()=>{active=false}},[loader,version])
  return {...state,reload}
}
export function useAction(reload){
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('')
  async function run(fn,success='Saved.'){if(busy)return false;setBusy(true);setError('');setNotice('');try{await fn();setNotice(success);reload?.();return true}catch(e){setError(message(e));return false}finally{setBusy(false)}}
  return {busy,error,notice,run}
}
export function Status({loading,error,notice}){return <>{loading&&<p role="status" className="shop-status">Loading…</p>}{error&&<p role="alert" className="shop-error">{error}</p>}{notice&&<p role="status" className="shop-notice">{notice}</p>}</>}
export function Layout({title,subtitle,children,action}){return <div className="shop"><Navbar/><main className="shop-main"><header className="shop-heading"><div><p className="shop-eyebrow">UNITRADE / CAMPUS MARKETPLACE</p><h1>{title}</h1>{subtitle&&<p>{subtitle}</p>}</div>{action}</header>{children}</main><footer className="shop-footer">UniTrade · Give campus essentials a second life.</footer></div>}
export function Empty({children}){return <div className="shop-empty">{children||'Nothing here yet.'} <Link to="/search">Browse marketplace</Link></div>}
export function Stars({value=0}){return <span className="shop-stars" aria-label={`${value} out of 5 stars`}>{'★'.repeat(Math.round(value))}{'☆'.repeat(5-Math.round(value))}</span>}
export function Photo({src,alt='',className=''}){return src?<img className={className} src={src} alt={alt} loading="lazy"/>:<div className={`shop-no-photo ${className}`}>No photo</div>}
