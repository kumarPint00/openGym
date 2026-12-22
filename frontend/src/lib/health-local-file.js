// The health store cache is device-only. Android's existing app-private file is excluded by
// manifest backup rules. iOS Directory.Data is Documents (backed up), so use LibraryNoCloud.
// Migrate the older iOS file only after the replacement has been successfully written/read.
import { nativePlatform, readJsonFile, writeJsonFile } from './mobile.js'
const nextOf=name=>name.replace(/\.json$/,'.next.json')
export async function writeLocalHealthFile(name, data) {
  if(await nativePlatform()!=='ios') return writeJsonFile(name,data)
  try {
    const {Filesystem,Directory,Encoding}=await import('@capacitor/filesystem')
    const directory=Directory.LibraryNoCloud
    if(!directory)return false // never fall back to backed-up Documents
    const text=JSON.stringify(data)
    const options={directory,encoding:Encoding.UTF8,recursive:true}
    if(typeof Filesystem.rename==='function'){
      await Filesystem.writeFile({...options,path:nextOf(name),data:text})
      await Filesystem.rename({directory,toDirectory:directory,from:nextOf(name),to:name})
    } else await Filesystem.writeFile({...options,path:name,data:text})
    // Directory may not have existed on first use; resolving it again marks it no-backup.
    if(typeof Filesystem.stat==='function')await Filesystem.stat({directory,path:name})
    return (await Filesystem.readFile({directory,encoding:Encoding.UTF8,path:name})).data===text
  }catch{return false}
}
export async function readLocalHealthFile(name){
  if(await nativePlatform()!=='ios')return readJsonFile(name)
  try{
    const {Filesystem,Directory,Encoding}=await import('@capacitor/filesystem')
    const directory=Directory.LibraryNoCloud
    if(!directory)return null
    const read=async path=>{
      try{return JSON.parse((await Filesystem.readFile({directory,encoding:Encoding.UTF8,path})).data)}catch{return null}
    }
    const local=await read(name) || await read(nextOf(name))
    if(local)return local
    const previous=await readJsonFile(name)
    if(previous && await writeLocalHealthFile(name,previous)) {
      // Only remove the old backed-up cache (not user logs) after verified migration.
      for(const path of [name,nextOf(name)]) {
        try{await Filesystem.deleteFile({directory:Directory.Data,path})}catch{}
      }
      return previous
    }
    return previous // still available in memory; future writes stay no-cloud only
  }catch{return null}
}
