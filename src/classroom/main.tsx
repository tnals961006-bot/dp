import 'pretendard/dist/web/static/pretendard-dynamic-subset.css'
import '@fontsource/cinzel/700.css'
import '@fontsource/jetbrains-mono/700.css'
import '../index.css'
import './classroom.css'
import {createRoot} from 'react-dom/client'
import {initDisplayScale} from '../utils/displayScale'
import {ClassroomApp} from './ClassroomApp'
initDisplayScale()
createRoot(document.getElementById('root')!).render(<ClassroomApp/>)
if(import.meta.env.PROD&&location.protocol==='https:'&&'serviceWorker' in navigator&&window.top===window.self){
  window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}))
}
