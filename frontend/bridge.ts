export interface Member {
 id:string; name:string; floor:number; x:number; y:number; look:number;status:number;scarf?:number;shirt?:number;glasses?:number
 cast?:boolean;sitting?:number|null;car?:string|null;carDesign?:string|null;hovering?:boolean;racing?:boolean;lap?:number;checkpoint?:number
}
export interface Size {w:number;h:number;size:number;start:number}
export interface Space {name:string;kind:'office'|'common'|'desk';owner:string|null;ownerName?:string}
export type Accessory={slot:number;code:number;x?:number;y?:number}
export type Generator={tiles:number[];name:string;enabled:boolean;designs:string[];roles:string[]}
export type Portal={tiles:number[];target:number|null;arrival:number|null;mode:'in'|'out'|'both';roles:string[];enabled:boolean;name?:string;w?:number;h?:number;track?:boolean}
export type Ghost={group?:{width:number;height:number;parts:Ghost[]};repeat?:number[];joins?:[number,number,number,number,number][];code:number;x:number;y:number;detail?:Detail}
export interface Detail {parts:Accessory[];locked?:boolean;flip?:boolean}
export type Picture={id:string;author?:string;width:number;height:number;cols:number;delays:number[];x:number;y:number;w:number;h:number}
export interface Draft {
 pictures:Picture[]
 campus?:boolean;operation?:string;lastOperation?:{id:string;actor:string}
 cells:number[];areas:number[];items:number[];tiles:number[];spaces:Record<number,Space>;meetings:number[]
 size:Size;zone:number;name:string;floor:number;rev:number;details:Record<number,Detail>
 generators:Generator[];portals:Portal[];doorTargets:Record<number,number>;closedDoors:number[];deleteRoom?:{id:number;name:string;rev:number}
 puertas:Record<number,number[]>;doorNames:Record<number,string>;trackDoors:number[];mover:{dx:number;dy:number}
}
type Rules=Record<string,boolean>
type Policy={rev:number;audit?:{actor:string;target:string;role:string;at:number;rules:Rules}[];roles:Record<string,Rules>;members:Record<string,{role:string;rules:Rules}>}
export interface Message {n:number;id:string;at:number;text:string;name:string;look:number;reactions?:{id:string;name:string;emoji:string}[]}
interface Sprite {nombre:string;tipo:string;ancho:number;alto:number;archived?:boolean}
interface Piece extends Sprite {panel:boolean;caminable:boolean;key:number;color:number;top:number;accent:number}
type Catalog=Map<number,Sprite&{codigo:number}>
export interface Plan {
 pictureFits(a:Picture,d:Size,floor:number,cells:number[],areas:number[],spaces:Draft['spaces'],rights:Rules|null,user:string):boolean
 modular:(floor:number,d:Size)=>boolean
 locationId:(areas:number[],p:{floor:number;x:number;y:number},d:Size)=>number
 support:(code:number)=>[number,number]|undefined
 accessory:(base:number,parts:Accessory[],code:number,x:number,y:number)=>Accessory
 position:(child:Accessory)=>{x:number;y:number}
 pieces:Piece[];labels:string[];baseNames:string[]
 landing(cells:number[],areas:number[],items:number[],portals:Portal[],d:Size,catalog:Catalog):number
 shape(w:number,h:number,start?:number):Size
 fits(w:number,h:number):boolean
 pixels(d:Size):{W:number;H:number}
 carDesigns:Record<string,string>
 carLimit:number
 generatorRoles:string[]
 carGenerator(tiles:number[]):Generator
 trackSize:Size
 circuit(d:Size):{W:number;H:number;line:number[][];targets:number[][];start:number[];box:{x:number;y:number};radius:number}
 road(x:number,y:number,d:Size):boolean
 center(i:number,d:Size):[number,number]
 index(x:number,y:number,d:Size):number
 code(key:number,color?:number,top?:number,accent?:number):number
 part(code:number,catalog?:Catalog):Piece|undefined
 span(i:number,p:Sprite,d:Size):number[]|null
 cover(items:number[],catalog:Catalog,d:Size):{desks:Set<number>;blocked:Set<number>;seats:Map<number,unknown>}
 valid(cells:number[],areas:number[],blocked:Set<number>,d:Size):boolean
 cleanLayers(cells:number[],tiles:number[],items:number[],catalog:Catalog,d:Size):{tiles:number[];items:number[]}|null
 remap(i:number,from:Size,to:Size,dx:number,dy:number):number
 reshape(a:number[],from:Size,to:Size,dx:number,dy:number,fill:number):number[]
}
interface Bridge{
 placeMenu:(button:HTMLElement,panel:HTMLElement)=>void
 travel:(tile?:number)=>void;exitName:string
 pictureEdit?:{id:string;preview?:Picture;valid?:boolean}
 messages:Message[];openPicker:(button:HTMLButtonElement,m:Message)=>void;reactTo:(m:Message,emoji:string)=>void
 stations:{seat:number;style:Record<string,number>}[];preview:boolean;mine:{room:number;roomName:string;zone:number;name:string;door:number|null}[]
 user:Member;auth:{rights:Rules;policy?:Policy;labels?:Record<string,string>};admin:boolean;roster:Member[]
 team:Member[];track:boolean;editing:boolean;online:boolean;panel:string;model:Draft&{roomShape:Size;roomName:string}
 canRename:boolean
 avatar:(a:Pick<Member,'look'|'shirt'|'glasses'|'scarf'>,clear?:boolean,dir?:string)=>string
 controls:{outfitColors:string[];shades:string[];avatars:string[];statuses:string[];tones:string[];tints:string[];palette:string[];grounds:string[][]}
 library:Catalog
 destinations:{id:number;name:string;rev:number;w:number;h:number}[]
 names:Record<number,string>;plan:Plan;kits:[string,number,number[][]][];seat:{room:number;roomName:string;seat:number}
 openFloor:(x:number,y:number)=>boolean;openDraft:(mode?:string)=>Draft|undefined;toDraft:(model:Draft,focus?:number)=>void;snapshot:()=>Draft;previewPiece:(code:number)=>string
 action:(msg:object)=>boolean;toast:(msg:string)=>void;show:(panel:string)=>void;visit:(a:Member)=>void;inspect:(a:Member)=>void
 area:(a:Member)=>string;walkTo:(x:number,y:number)=>void;sitAt:(seat:number)=>void;nearestSeat:()=>number;nearCar:()=>string|undefined;nearGenerator:()=>{area:Generator;x:number;y:number;tile:number}|undefined;generateCar:(design:string,anchor:number)=>void;fleet:{total:number;free:number};useCar:()=>void;carPreview:(design:string)=>string;walkExit:()=>void;icon:(name:string)=>string
 focusArea?:{x:number;y:number;w:number;h:number}
 editorLayout?:(w:number,h:number,width:number,height:number)=>{sc:number;left:number;top:number;h:number}
 frame:(time:number)=>any;installRace:(mod:object)=>void;hover:(i:number,valid:boolean,tiles?:number[],ghost?:Ghost)=>void
 select:(tiles:number[],highlight?:Ghost,multi?:boolean)=>void;ghost:(ghost:Ghost)=>HTMLCanvasElement
}
export const bridge:Bridge=(window as any).nexoBridge
