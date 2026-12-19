/* Standalone browser engine runs off the UI thread; no MATLAB/network service. */
importScripts('./Edward_BEV_Virtual_Platform.js');
self.onmessage=async({data})=>{let percent=-1;try{const result=await self.EdwardBEV.simulateAsync(data,p=>{const next=Math.floor(p*100);if(next!==percent){percent=next;self.postMessage({progress:p});}});self.postMessage({result});}catch(e){self.postMessage({error:e.message});}};
