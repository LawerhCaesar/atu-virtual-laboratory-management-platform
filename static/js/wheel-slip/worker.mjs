import {simulate} from "./model.mjs";
import {simulateResearch} from './research.mjs';
self.onmessage = event => {
  try { const result=simulate(event.data);if(event.data.profile==='research-v1')result.pairedControlOff=simulateResearch({...event.data,absEnabled:false,tcsEnabled:false});self.postMessage({ok:true,result}); }
  catch (error) { self.postMessage({ok:false,error:error.message}); }
};
