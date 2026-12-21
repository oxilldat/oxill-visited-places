import { parse, stringify } from 'yaml';
import sample from '../fixtures/park.json';
import googleSample from '../fixtures/google-british-museum.json';
export const parseYaml = parse, stringifyYaml = stringify;
export const normalizePath = path => path.replace(/\\/g, '/');
export const getLanguage = () => 'ru';
export const getFrontMatterInfo = raw => {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  return { exists: !!m, frontmatter: m?.[1] ?? '', contentStart: m?.[0].length ?? 0 };
};
function make(tag, opts = {}) {
  if (typeof opts === 'string') opts = { cls: opts };
  const el = document.createElement(tag);
  if (opts.cls) el.className = opts.cls;
  if (opts.text) el.textContent = opts.text;
  for (const [k,v] of Object.entries(opts.attr ?? {})) el.setAttribute(k,v);
  for (const k of ['type','placeholder','href']) if (opts[k]) el.setAttribute(k,opts[k]);
  return el;
}
HTMLElement.prototype.createEl = function(tag, opts) { const el=make(tag,opts); this.append(el); return el; };
HTMLElement.prototype.createDiv = function(opts) { return this.createEl('div',opts); };
HTMLElement.prototype.createSpan = function(opts) { return this.createEl('span',opts); };
HTMLElement.prototype.empty = function() { this.replaceChildren(); };
HTMLElement.prototype.addClass = function(...cls) { this.classList.add(...cls); };
HTMLElement.prototype.setText = function(text) { this.textContent=text; };
export class Component {
  refs=[]; load() {} registerEvent(ref) { this.refs.push(ref); } unload() { this.refs.forEach(r=>r?.()); }
}
export class Modal {
  constructor(app) {
    this.app=app; this.container=document.createElement('div'); this.container.className='modal-container';
    this.modalEl=this.container.createDiv('modal'); this.titleEl=this.modalEl.createDiv('modal-title'); this.contentEl=this.modalEl.createDiv('modal-content');
    const close=this.modalEl.createEl('button',{cls:'modal-close-button',text:'×',attr:{'aria-label':'Закрыть окно'}});close.onclick=()=>this.close();
  }
  setTitle(text) { this.titleEl.textContent=text; }
  open() { document.body.append(this.container); this.onOpen?.(); }
  close() { this.onClose?.(); this.container.remove(); }
}
export class Notice { constructor(text) { document.getElementById('preview-notice').textContent=text; } }
export function setIcon(el,icon) { el.textContent=({x:'×',plus:'+',minus:'−'})[icon]??'⌖'; }
export const requestUrl = async ({url}) => {const text=/google\.com\/maps\/preview\/place/.test(url)?googleSample.details:/google|goo\.gl/.test(url)?googleSample.html:sample.html;return {status:200,text,arrayBuffer:new TextEncoder().encode(text).buffer};};
export class Menu {
  items=[];
  addItem(callback){const item={};const builder={setTitle:text=>{item.title=text;return builder;},setIcon:()=>builder,onClick:fn=>{item.action=fn;return builder;}};callback(builder);this.items.push(item);return this;}
  showAtMouseEvent(event){document.querySelector('.preview-menu')?.remove();const menu=document.body.createDiv('preview-menu');menu.style.cssText=`position:fixed;z-index:60;left:${Math.min(event.clientX,innerWidth-230)}px;top:${Math.min(event.clientY,innerHeight-160)}px;background:var(--background-primary);border:1px solid var(--background-modifier-border);padding:6px;border-radius:8px;display:grid;min-width:210px`;for(const item of this.items){const button=menu.createEl('button',{text:item.title});button.onclick=()=>{menu.remove();item.action();};}setTimeout(()=>document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))menu.remove();},{once:true}),0);}
}
export class TFile { extension='md'; constructor(path) {this.path=path;} }
export class TFolder { constructor(path) {this.path=path;} }
class Events {
  listeners=new Map();
  on(event,fn){if(!this.listeners.has(event))this.listeners.set(event,new Set());this.listeners.get(event).add(fn);return()=>this.listeners.get(event)?.delete(fn);}
  emit(event,...args){this.listeners.get(event)?.forEach(fn=>fn(...args));}
}
class Vault extends Events {
  files=new Map(); contents=new Map();
  getMarkdownFiles(){return [...this.files.values()].filter(f=>f instanceof TFile&&f.path.endsWith('.md'));}
  getAbstractFileByPath(path){return this.files.get(path)??null;}
  async createFolder(path){this.files.set(path,new TFolder(path));}
  async create(path,text){if(this.files.has(path))throw Error('Exists');const f=new TFile(path);this.files.set(path,f);this.contents.set(path,text);this.emit('create',f);return f;}
  async read(f){return this.contents.get(f.path);}
  async cachedRead(f){return this.read(f);}
  async process(f,fn){this.contents.set(f.path,fn(await this.read(f)));this.emit('modify',f);}
  getResourcePath(f){return this.contents.get(f.path)||'';}
  async createBinary(path,data){const f=new TFile(path);this.files.set(path,f);this.contents.set(path,URL.createObjectURL(new Blob([data])));return f;}
}
export class App {
  vault=new Vault(); workspace=new Events(); plugins={plugins:{'oxill-forms':{api:{openForm:(...args)=>this.form(...args)}}}};
  constructor(){this.workspace.openLinkText=async path=>{document.getElementById('preview-note').textContent=this.vault.contents.get(path)??path;};this.workspace.getLeaf=()=>({openFile:async f=>this.workspace.openLinkText(f.path)});}
  isDarkMode(){return document.body.classList.contains('theme-dark');}
  form(definition,options={}){
    return new Promise(resolve=>{
      const modal=new Modal(this);modal.setTitle(`${definition.title} · Oxill Forms (стенд)`);
      const form=modal.contentEl.createEl('form');
      for(const field of definition.fields){const label=form.createEl('label');label.createSpan({text:field.label});let input;
        if(field.input.type==='select'){input=label.createEl('select');for(const opt of field.input.options)input.createEl('option',{text:opt.label,attr:{value:opt.value}});}
        else input=label.createEl(field.input.type==='textarea'?'textarea':'input');
        if(input.tagName==='INPUT'){input.type=field.input.type==='number'?'number':field.input.type==='date'?'date':'text';input.step='any';}
        input.name=field.name;input.required=!!field.required;input.value=options.values?.[field.name]??(field.name==='url'?sample.url:'');
        if(field.description)label.createEl('small',{text:field.description});
      }
      const actions=form.createDiv('preview-actions');const cancel=actions.createEl('button',{text:'Отмена',attr:{type:'button'}});cancel.onclick=()=>modal.close();actions.createEl('button',{text:'Сохранить',cls:'mod-cta',attr:{type:'submit'}});
      modal.onClose=()=>resolve({ok:false,getData:()=>({})});
      form.onsubmit=e=>{e.preventDefault();const values=Object.fromEntries(new FormData(form));modal.onClose=null;modal.close();resolve({ok:true,getData:()=>values});};modal.open();
    });
  }
}

export class PluginSettingTab {
  constructor(app,plugin){this.app=app;this.plugin=plugin;this.containerEl=document.createElement('div');}
  update(){this.display();}
  display(){this.containerEl.empty();for(const group of this.getSettingDefinitions()){
    const el=this.containerEl.createDiv('setting-group '+(group.cls||''));el.createEl('h3',{text:group.heading});const items=el.createDiv('setting-items');
    for(const def of group.items){const row=items.createDiv('setting-item');const info=row.createDiv('setting-item-info');info.createDiv({cls:'setting-item-name',text:def.name});const descEl=info.createDiv({cls:'setting-item-description',text:def.desc||''});const controls=row.createDiv('setting-item-control');
      if(def.control){const c=def.control;const input=controls.createEl(c.type==='dropdown'?'select':'input');if(c.type==='dropdown')for(const [value,text]of Object.entries(c.options))input.createEl('option',{text,attr:{value}});else input.type='checkbox';input.setAttribute('aria-label',def.name);const value=this.getControlValue(c.key);if(c.type==='toggle')input.checked=value;else input.value=value;input.onchange=()=>this.setControlValue(c.key,c.type==='toggle'?input.checked:input.value);}
      if(def.render)def.render({descEl,addText:fn=>{const inputEl=controls.createEl('input');const control={inputEl,setPlaceholder(v){inputEl.placeholder=v;return this;},setValue(v){inputEl.value=v;return this;},getValue(){return inputEl.value;},onChange(fn){inputEl.oninput=()=>fn(inputEl.value);return this;}};fn(control);}});
    }
  }}
}
