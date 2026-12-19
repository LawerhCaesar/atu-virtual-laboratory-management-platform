import './Edward_BEV_Virtual_Platform.js';
import {simulateWithBattery} from './shared-battery.mjs';
self.onmessage=async({data})=>{let percent=-1;try{const result=await simulateWithBattery(self.EdwardBEV,data.input,p=>{const next=Math.floor(p*100);if(next!==percent){percent=next;self.postMessage({progress:p});}},null,data.options);self.postMessage({result});}catch(e){self.postMessage({error:e.message});}};
