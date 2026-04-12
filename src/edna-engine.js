/**
 * EDNA Identity Engine — Device-Independent Behavioral Biometrics
 * Uses ONLY universal signals identical on every device (PC/Mac/iPhone/Android).
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
const IDENTITY_KEYS=["timingDistribution","timingEntropy","autocorrelation","naturalDrift","pathCurvature","speedVariation","scrollBehavior","clickDuration","readingPauses","interactionMap","corrections","typingBursts","eventRate"];
const CORE_KEYS=["timingDistribution","timingEntropy","autocorrelation","naturalDrift","corrections","typingBursts","eventRate","speedVariation"];
const SIGNAL_WEIGHTS={timingDistribution:3,timingEntropy:3,autocorrelation:2.5,naturalDrift:2.5,corrections:2.5,typingBursts:2.5,eventRate:2,speedVariation:2,scrollBehavior:1.5,readingPauses:1.5,pathCurvature:1,clickDuration:1,interactionMap:0.8};
const MATCH_THRESHOLD=0.88;
const PREFIXES=["Echo","Nova","Flux","Drift","Pulse","Vox","Nyx","Rune","Aura","Zen","Hex","Lyra","Onyx","Iris","Volt","Cipher","Prism","Glitch","Haze","Shard","Phantom","Orbit","Nexus","Aria","Blaze","Crest","Dusk","Ember","Frost","Glyph"];
const SUFFIXES=["Walker","Weaver","Singer","Keeper","Runner","Dancer","Dreamer","Finder","Seeker","Maker","Rider","Caster","Diver","Spark","Storm","Shade","Wind","Flow","Tide","Bloom","Wing","Stone","Fern","Ray","Mist","Star","Vale","Thorn","Reed","Forge"];
function generateName(v){let s=0;for(let i=0;i<v.length;i++){s+=Math.floor(v[i]*1000)*(i+1);s=((s<<5)-s+Math.floor(v[i]*7919))|0;}s=Math.abs(s);return PREFIXES[s%30]+SUFFIXES[Math.floor(s/30)%30]+"_"+(s%900+100);}
function getWeightedVector(sig){return IDENTITY_KEYS.map(k=>(typeof sig[k]==="number"?sig[k]:0)*(SIGNAL_WEIGHTS[k]||1));}
function cosSim(a,b){let d=0,ma=0,mb=0;for(let i=0;i<a.length;i++){d+=a[i]*b[i];ma+=a[i]*a[i];mb+=b[i]*b[i];}return(ma&&mb)?d/(Math.sqrt(ma)*Math.sqrt(mb)):0;}
let _ednaScope=null;
function setEdnaScope(prefix){_ednaScope=prefix;}
function _vaultKey(){return _ednaScope?_ednaScope+"::edna-identity-vault":"edna-identity-vault";}
function loadVault(){try{return JSON.parse(localStorage.getItem(_vaultKey()))||[];}catch{return[];}}
function saveVault(v){try{localStorage.setItem(_vaultKey(),JSON.stringify(v));}catch{}}
function resolveIdentity(sig,weighted){const vault=loadVault();let best=null,bestS=0;for(const id of vault){if(!id.weightedVector)continue;const s=cosSim(weighted,id.weightedVector);if(s>bestS){bestS=s;best=id;}}if(bestS>=MATCH_THRESHOLD&&best){best.weightedVector=best.weightedVector.map((v,i)=>v*0.7+weighted[i]*0.3);best.lastSeen=Date.now();best.visits++;saveVault(vault);return{state:"recognized",name:best.name,matchScore:bestS,matchType:"behavioral",knownCount:vault.length};}const name=generateName(weighted);vault.push({name,weightedVector:weighted,createdAt:Date.now(),lastSeen:Date.now(),visits:1,devices:["unknown"]});saveVault(vault);return{state:"new",name,matchScore:0,matchType:"",knownCount:vault.length};}
if(typeof module!=="undefined"&&module.exports){module.exports={IDENTITY_KEYS,CORE_KEYS,SIGNAL_WEIGHTS,MATCH_THRESHOLD,generateName,getWeightedVector,cosSim,loadVault,saveVault,resolveIdentity,setEdnaScope};}
