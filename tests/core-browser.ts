// Real app fixture: both the renderer and the app import Core, with one
// application-provided platform adapter. No native module may reach the browser.
export const coreApp = `
import { Application, ApplicationSettings, Button, Label, Http, Connectivity, Color, File, Folder, knownFolders, path, ImageSource, XmlParser, Property, VirtualArray, NativeWindow, fromObjectRecursive, GridLayout, ItemSpec } from '@nativescript/core'
import {NativeWindow as DeepWindow} from '@nativescript/core/native-window'
import {getString} from '@nativescript/core/http'
import * as settings from '@nativescript/core/application-settings'
import {platform} from './service.js'
import {page} from './homepage.tsx'
import {page as implicit} from './homepage'
import Home from './home.vue'
import Aliased from '@/home.vue'
import Ordinary from './ordinary.vue'
import {value} from '~/nested'
import {read} from 'third-party-controls'
const label=new Label()
label.text='Checking'
Application.run({create:()=>label})
const check=(condition,what)=>{if(!condition)throw Error('Failed: '+what)}
async function run(){
 const host=document.querySelector('.ns-root')
 const button=new Button();host.append(button.element)
 const style=getComputedStyle(button.element)
 check(getComputedStyle(document.body).marginTop==='3px'&&getComputedStyle(host).height==='640px'&&getComputedStyle(label.element).whiteSpace==='normal','layout overrides')
 check(style.borderRadius==='18px'&&style.backgroundColor==='rgb(1, 35, 69)'&&parseFloat(style.minHeight)>0,'theme overrides and remaining defaults')
 button.element.hidden=true;check(style.display==='none','hidden beats built-in theme')
 button.className='probe';check(style.display==='flex','state override');button.element.remove()
 check(platform==='web'&&value===42,'platform file precedence')
 check(page==='webpage'&&implicit===page&&Home.name==='WebHome'&&Home===Aliased&&Ordinary.name==='Ordinary','TSX/Vue platform selection')
 check(NativeWindow===DeepWindow && read()==='browser','adapter identity')
 const info=await Http.request('data:application/json,%7B%22a%22%3A1%7D')
 check(info.statusCode===200&&info.content.toJSON().a===1,'request')
 check(await getString('data:text/plain,hello')==='hello','deep Http.getString')
 const file=knownFolders.documents().getFolder('sample').getFile('one.txt')
 const seen=await file.readText()
 if(seen)check(seen==='Hello 🌍','persisted unicode')
 await file.writeText('Hello ');file.appendTextSync('🌍')
 check(file.readTextSync()==='Hello 🌍'&&file.size===10,'unicode file')
 const destination=path.join(file.parent.path,'copy')
 await file.copy(destination)
 const copy=File.fromPath(destination);copy.renameSync('two')
 check(!File.exists(destination)&&file.parent.contains('two')&&file.parent.getEntitiesSync().length===2,'copy and rename')
 await copy.remove()
 check(Folder.exists(file.parent.path)&&!File.exists(copy.path),'remove')
 settings.setNumber('count',7);ApplicationSettings.clear()
 check(!settings.hasKey('count')&&File.exists(file.path),'isolated settings')
 const canvas=document.createElement('canvas');canvas.width=30;canvas.height=20
 const source=await ImageSource.fromBase64(canvas.toDataURL())
 const target=knownFolders.temp().getFile('image.png')
 source.resize(15).saveToFile(target.path,'png')
 const restored=await ImageSource.fromFile(target.path)
 check(restored.width===15&&restored.height===10,'image decode, resize, encode and restore')
 const changes=[];Connectivity.startMonitoring(type=>changes.push(type));dispatchEvent(new Event('offline'));Connectivity.stopMonitoring();dispatchEvent(new Event('online'))
 check(changes.length===1,'network listener cleanup')
 const events=[];new XmlParser(e=>events.push(e.eventType)).parse('<a>ok</a>')
 check(events.length===3,'xml')
 check(new Color('red').r===255&&new Color('red').equals(new Color('#ff0000')),'color')
 const virtual=new VirtualArray(10);virtual.loadSize=2;virtual.on('itemsLoading',e=>virtual.load(e.index,['A','B']));virtual.getItem(0);check(virtual.getItem(1)==='B','virtual array')
 const model=fromObjectRecursive({nested:{text:'A'}})
 let notifications=0;model.nested.on('propertyChange',()=>notifications++);model.nested.set('text','B');check(notifications===1,'recursive observable')
 const bound=new Label();bound.bind({sourceProperty:'nested.text',targetProperty:'text',twoWay:true},model)
 check(bound.text==='B','initial binding');model.nested.text='C';check(bound.text==='C','binding update');bound.text='D';check(model.nested.text==='D','two-way update');bound.unbind('text');check(!model.hasListeners('propertyChange'),'binding cleanup')
 class Status extends Label {}
 const prop=new Property({name:'status',defaultValue:'none'});prop.register(Status)
 const s=new Status();s.status='ok';check(s.status==='ok','custom property')
 const grid=new GridLayout();grid.addRow(new ItemSpec(1,'star'));grid.addRow(new ItemSpec(44,'pixel'));check(grid.getRows()[1].value===44,'grid spec')
 await label.animate({duration:1,opacity:0.8});check(label.opacity===0.8,'animation commit')
 label.text=seen?'Restored':'Passed'
}
run().catch(error=>{label.text=String(error);throw error})
`
