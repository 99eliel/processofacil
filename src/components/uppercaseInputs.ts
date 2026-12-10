import {upperText,shouldUppercaseInput} from '../domain/registrationText'
/** Capture native input before React handles it, so the stored state (not only CSS) is uppercase. */
export function installUppercaseInputs(){
 const convert=(event:Event)=>{
  const el=event.target
  if(!(el instanceof HTMLInputElement||el instanceof HTMLTextAreaElement)||el.readOnly||el.disabled||(event as InputEvent).isComposing)return
  const type=el instanceof HTMLTextAreaElement?'textarea':el.type
  if(!shouldUppercaseInput(type,!!el.closest('[data-preserve-case]'),el.value))return
  const value=el.value,next=upperText(value)
  if(next===value)return
  const start=el.selectionStart,end=el.selectionEnd
  const setter=Object.getOwnPropertyDescriptor(el instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value')?.set
  if(!setter)return
  setter.call(el,next)
  if(start!==null&&end!==null)el.setSelectionRange(upperText(value.slice(0,start)).length,upperText(value.slice(0,end)).length)
  if(event.type==='compositionend')el.dispatchEvent(new Event('input',{bubbles:true}))
 }
 document.addEventListener('input',convert,true)
 document.addEventListener('compositionend',convert,true)
 return ()=>{document.removeEventListener('input',convert,true);document.removeEventListener('compositionend',convert,true)}
}
