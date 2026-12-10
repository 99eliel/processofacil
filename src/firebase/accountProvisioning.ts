import {initializeApp,deleteApp} from 'firebase/app'
import {initializeAuth,inMemoryPersistence,createUserWithEmailAndPassword,updateProfile,signOut} from 'firebase/auth'
import {firebaseConfig} from './config'
/** Auxiliary in-memory Auth instance. Never signs out or replaces the administrator's main session. */
export async function createAccessAccount(email:string,password:string,name:string){
 const app=initializeApp(firebaseConfig,'pf-provision-'+crypto.randomUUID())
 const aux=initializeAuth(app,{persistence:inMemoryPersistence})
 try{
  const result=await createUserWithEmailAndPassword(aux,email.trim(),password)
  try{await updateProfile(result.user,{displayName:name})}catch{/* Membership contains authoritative name. */}
  return result.user.uid
 }finally{try{await signOut(aux)}catch{/* App disposal still runs. */}await deleteApp(app)}
}
