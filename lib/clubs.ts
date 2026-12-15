import { SQUAD_PROFILES } from './squads';
import { getPlayerPosition } from './formations';
export type League = 'pl' | 'laliga' | 'bundesliga';
export type Club = { id:string; name:string; short:string; english:string; league:League; color:string; secondary:string; shorts:string; rank:number; stars:string[]; heights:number[]; weights:number[]; players:string[] };
export const LEAGUES = [{id:'pl',name:'프리미어리그',english:'PREMIER LEAGUE',country:'ENGLAND'}, {id:'laliga',name:'라리가',english:'LALIGA',country:'SPAIN'}, {id:'bundesliga',name:'분데스리가',english:'BUNDESLIGA',country:'GERMANY'}] as const;
// Club selection is fixed to the top five in the completed 2025/26 season.
// Representative 2025/26 starting XI, with documented public body-profile references.
const heights = [191,178,188,190,181,184,180,177,178,189,182];
const weights = [86,73,83,88,76,80,76,71,74,86,77];
function club(id:string,name:string,short:string,english:string,league:League,color:string,secondary:string,shorts:string,rank:number,stars:string[]):Club {return {id,name,short,english,league,color,secondary,shorts,rank,stars,heights:[...heights],weights:[...weights],players:[]};}
export const CLUBS:Club[] = [
  club('arsenal','아스널','ARS','ARSENAL','pl','#e4353d','#ffffff','#ffffff',1,['SAKA','GYÖKERES','MARTINELLI']),
  club('man-city','맨체스터 시티','MCI','MANCHESTER CITY','pl','#7ec9e8','#ffffff','#ffffff',2,['FODEN','HAALAND','DOKU']),
  club('man-utd','맨체스터 유나이티드','MUN','MANCHESTER UNITED','pl','#d72d32','#ffffff','#ffffff',3,['AMAD','ŠEŠKO','CUNHA']),
  club('aston-villa','애스턴 빌라','AVL','ASTON VILLA','pl','#852b45','#a8d8e8','#ffffff',4,['ROGERS','WATKINS','BUENDÍA']),
  club('liverpool','리버풀','LIV','LIVERPOOL','pl','#d52935','#ffffff','#d52935',5,['SALAH','ISAK','GAKPO']),
  club('barcelona','FC 바르셀로나','BAR','FC BARCELONA','laliga','#a71c48','#213e99','#202e75',1,['YAMAL','LEWANDOWSKI','RAPHINHA']),
  club('real-madrid','레알 마드리드','RMA','REAL MADRID','laliga','#eeeef2','#b9a571','#eeeef2',2,['RODRYGO','MBAPPÉ','VINI JR.']),
  club('villarreal','비야레알','VIL','VILLARREAL CF','laliga','#f4db39','#254777','#f4db39',3,['PÉPÉ','MIKAUTADZE','MOLEIRO']),
  club('atletico','아틀레티코 마드리드','ATM','ATLÉTICO DE MADRID','laliga','#dd3442','#ffffff','#233570',4,['SIMEONE','ÁLVAREZ','BAENA']),
  club('betis','레알 베티스','BET','REAL BETIS','laliga','#239960','#ffffff','#ffffff',5,['ANTONY','HERNÁNDEZ','EZ ABDE']),
  club('bayern','바이에른 뮌헨','FCB','FC BAYERN MÜNCHEN','bundesliga','#db303c','#ffffff','#db303c',1,['OLISE','KANE','LUIS DÍAZ']),
  club('dortmund','보루시아 도르트문트','BVB','BORUSSIA DORTMUND','bundesliga','#eedb25','#181818','#181818',2,['ADEYEMI','GUIRASSY','BEIER']),
  club('leipzig','RB 라이프치히','RBL','RB LEIPZIG','bundesliga','#f0f0ef','#d73343','#d73343',3,['BAKAYOKO','RÔMULO','NUSA']),
  club('stuttgart','VfB 슈투트가르트','VFB','VFB STUTTGART','bundesliga','#eeeeee','#d7363e','#eeeeee',4,['LEWELING','UNDAV','FÜHRICH']),
  club('hoffenheim','TSG 호펜하임','TSG','TSG HOFFENHEIM','bundesliga','#2871bf','#ffffff','#2871bf',5,['TOURÉ','ASLLANI','KRAMARIĆ']),
];
// Approximate flagship forward heights/weights in centimetres/kilograms.
const bodies:Record<string,[number,number][]> = {'man-city':[[171,70],[195,94],[173,66]],'liverpool':[[175,72],[192,77],[193,81]],'real-madrid':[[174,64],[178,75],[176,73]],'barcelona':[[178,76],[186,81],[176,64]],'bayern':[[180,78],[188,86],[180,70]],'arsenal':[[178,65],[189,90],[178,75]]};
Object.assign(bodies, {
  'man-utd':[[173,72],[194,85],[183,76]], 'aston-villa':[[187,82],[180,70],[172,72]],
  'villarreal':[[183,75],[176,71],[171,67]], 'atletico':[[173,75],[170,71],[174,70]],
  'betis':[[174,63],[176,79],[177,73]], 'dortmund':[[180,75],[187,82],[183,72]],
  'leipzig':[[179,73],[193,79],[180,73]], 'stuttgart':[[185,86],[179,86],[181,73]],
  'hoffenheim':[[175,70],[188,81],[177,73]],
});
// Star profile order maps to stable player indexes 10, 9, 8. Their current
// playing positions are supplied by each club's formation.
for (const c of CLUBS) bodies[c.id]?.forEach(([h,w],i)=>{const slot=[10,9,8][i];c.heights[slot]=h;c.weights[slot]=w;});
for (const c of CLUBS) {
 const profile=SQUAD_PROFILES[c.id];
 c.players=[...(profile?.map(p=>p[0])??Array.from({length:8},(_,i)=>`${c.short} ${['GK','LB','CB','CB','RB','CM','CDM','CM'][i]}`)),c.stars[2],c.stars[1],c.stars[0]];
 profile?.forEach(([,h,w],i)=>{c.heights[i]=h;c.weights[i]=w??Math.round(weights[i]*(h/heights[i])**2);});
}
export const getClub = (id:string|null|undefined) => CLUBS.find(c=>c.id===id) ?? CLUBS[0];
export const POSITIONS = ['GK','LB','CB','CB','RB','CM','CDM','CM','LW','ST','RW'];
export function playerName(c:Club,index:number) {return c.players[index]??`${c.short} ${getPlayerPosition(c.id,index)}`;}
