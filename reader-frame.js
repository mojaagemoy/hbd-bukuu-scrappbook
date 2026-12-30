// A fixed logical viewport for the original realistic page-flip animation.
// The outer phone viewport scales this frame as a unit, keeping the background
// and layout independent of the geometry of the moving page.
(function(){
  const params=new URLSearchParams(location.search);
  const mode=params.get("_reader");
  window.frameReaderMode=mode==="portrait"||mode==="landscape"?mode:null;
  window.frameStartPage=Math.max(0,Math.min(23,Number(params.get("_page"))||0));
  window.mountStableReader=function(){
    if(window.frameReaderMode)return false;
    if(!window.useStableBook())return false;
    // Without the external flip library, use the previous local fallback.
    // No reader frame is needed for that engine.
    if(!window.St?.PageFlip)return false;
    document.body.classList.add("reader-host");
    document.querySelector(".scene").hidden=true;
    const shell=document.createElement("div");shell.className="reader-shell";
    const iframe=document.createElement("iframe");iframe.className="reader-view";
    iframe.title="The Art of Being You — buku Reza";
    iframe.setAttribute("allow","microphone");
    shell.append(iframe);document.body.append(shell);
    let currentMode=null, page=0, timer;
    function resize(){
      const vw=document.documentElement.clientWidth;
      const probe=document.createElement("div");
      probe.style.cssText="position:fixed;visibility:hidden;pointer-events:none;width:0;height:100svh";
      document.body.append(probe);const vh=probe.getBoundingClientRect().height||innerHeight;probe.remove();
      const nextMode=vh>=vw?"portrait":"landscape";
      const fw=nextMode==="portrait"?424:824, fh=690;
      // Use a stable small viewport height, unaffected by browser-bar movement.
      const scale=Math.min(vw/fw,vh/fh);
      shell.style.width=(fw*scale)+"px";
      shell.style.height=(fh*scale)+"px";
      iframe.style.width=fw+"px";iframe.style.height=fh+"px";
      iframe.style.transform="scale("+scale+")";
      if(currentMode!==nextMode){
        try{page=iframe.contentWindow.__rezaCurrentPage??page}catch(e){}
        currentMode=nextMode;
        const url=new URL(location.href);
        url.searchParams.set("_reader",nextMode);url.searchParams.set("_page",String(page));
        url.hash="";
        iframe.src=url.toString();
      }
    }
    resize();
    window.addEventListener("resize",()=>{clearTimeout(timer);timer=setTimeout(resize,150)});
    window.addEventListener("orientationchange",()=>{clearTimeout(timer);timer=setTimeout(resize,180)});
    return true;
  };
})();
