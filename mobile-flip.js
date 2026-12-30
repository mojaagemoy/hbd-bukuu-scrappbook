/* Fixed-frame mobile reader, independent of StPageFlip's viewport resizing.
 * Uses the original page nodes so every existing interactive feature stays bound.
 */
(function () {
  const portrait = () => window.innerHeight >= window.innerWidth;
  const touchDevice = () => matchMedia("(pointer: coarse)").matches ||
      (navigator.maxTouchPoints > 0 && !matchMedia("(any-hover: hover)").matches);
  window.useStableBook = () => touchDevice() || window.innerWidth <= 700;
  class StablePageFlip {
    constructor(root, settings) {
      this.root = root; this.settings = settings; this.events = {};
      this.pages = []; this.slots = []; this.index = 0; this.busy = false;
      this.mode = portrait() ? "portrait" : "landscape";
      document.body.classList.add("mobile-book");
      root.classList.add("stable-flip");
      let start = null, lastSwipe = 0;
      root.addEventListener("pointerdown", e => {
        if (e.button !== 0 || e.target.closest("button,a,input,dialog")) return;
        start = {x:e.clientX,y:e.clientY};
      });
      root.addEventListener("pointerup", e => {
        if (!start) return;
        const dx=e.clientX-start.x, dy=e.clientY-start.y; start=null;
        if(Math.abs(dx)>35 && Math.abs(dx)>Math.abs(dy)*1.35){
          lastSwipe=Date.now(); dx<0?this.flipNext():this.flipPrev();
        }
      });
      root.addEventListener("pointercancel",()=>{start=null});
      root.addEventListener("click",e=>{
        if(e.target.closest("button,a,input,dialog") || Date.now()-lastSwipe<500)return;
        const r=root.getBoundingClientRect();
        if(e.clientY<r.bottom-r.height*.17)return;
        const x=(e.clientX-r.left)/r.width;
        if(x>.84)this.flipNext();
        else if(x<.16)this.flipPrev();
      });
      let resizeTimer;
      const onResize=()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>this.resize(),150)};
      window.addEventListener("resize",onResize);
      window.addEventListener("orientationchange",onResize);
      if(window.visualViewport)window.visualViewport.addEventListener("resize",onResize);
    }
    on(type,fn){(this.events[type] ||= []).push(fn)}
    emit(type,data){(this.events[type]||[]).forEach(fn=>fn({data,object:this}))}
    getCurrentPageIndex(){return this.index}
    getPageCount(){return this.pages.length}
    getOrientation(){return this.mode}
    loadFromHTML(nodes){
      this.pages=Array.from(nodes);
      this.pages.forEach((page,i)=>{
        const slot=document.createElement("div");
        slot.className="stable-sheet";slot.dataset.index=String(i);
        this.root.append(slot);slot.append(page);this.slots.push(slot);
      });
      this.measure();this.render();
    }
    visible(i){
      if(this.mode==="portrait"||i===0||i===this.pages.length-1)return [i];
      const start=i%2===0?i-1:i;return [start,start+1];
    }
    measure(){
      // Use the layout viewport and small viewport height: browser-toolbar
      // animation must not change the size of the book on every turn.
      const vw=document.documentElement.clientWidth;
      const probe=document.createElement("div");probe.style.cssText="position:fixed;visibility:hidden;pointer-events:none;height:100svh;width:0";
      document.body.append(probe);const vh=probe.getBoundingClientRect().height||window.innerHeight;probe.remove();
      this.mode=vh>=vw?"portrait":"landscape";
      const screenWidth=window.screen?.width||vw;
      const viewportScale=window.visualViewport?.scale||1;
      const ui=this.mode==="portrait"&&touchDevice()&&vw>=700
        ?Math.min(3,Math.max(1,vw/screenWidth,1/viewportScale)):1;
      const count=this.mode==="portrait"?1:2;
      const margin=14*ui, reserve=(this.mode==="portrait"?140:78)*ui;
      const maxPage=450*ui;
      const width=Math.max(60,Math.min(maxPage,(vw-2*margin)/count,Math.max(60,vh-reserve)/1.4));
      const height=width*1.4;
      document.body.style.setProperty("--stable-ui",String(ui));
      this.root.style.setProperty("--stable-scale",String(width/400));
      this.root.style.setProperty("--stable-page-width",width+"px");
      this.root.style.setProperty("--stable-page-height",height+"px");
      this.root.style.setProperty("--stable-book-width",width*count+"px");
      this.measureKey=[Math.round(vw),Math.round(vh),this.mode,Math.round(width)].join(":");
    }
    resize(){
      const oldMode=this.mode, oldKey=this.measureKey;
      this.measure();
      if(this.measureKey===oldKey)return;
      this.finish();
      if(this.mode==="landscape"&&this.index>0&&this.index<this.pages.length-1&&this.index%2===0)this.index--;
      this.render();
      if(oldMode!==this.mode)this.emit("changeOrientation",this.mode);
      this.emit("changeState","read");
    }
    render(){
      const shown=this.visible(this.index);
      this.slots.forEach((slot,i)=>{
        const n=shown.indexOf(i),p=this.pages[i];
        slot.hidden=n<0;slot.inert=n<0;
        p.classList.toggle("--left",shown.length===2&&n===0);
        p.classList.toggle("--right",shown.length===2&&n===1);
      });
    }
    finish(){
      clearTimeout(this.timer);if(this.clone)this.clone.remove();this.clone=null;this.busy=false;
      this.root.classList.remove("stable-arrive");
    }
    go(index){
      if(this.busy)return;
      index=Math.max(0,Math.min(this.pages.length-1,index));
      if(this.mode==="landscape"&&index>0&&index<this.pages.length-1&&index%2===0)index--;
      if(index===this.index)return;
      const old=this.visible(this.index), forward=index>this.index;
      const oldSlot=this.slots[old[forward?old.length-1:0]];
      this.index=index;const next=this.visible(index);this.finish();this.render();
      const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
      if(!reduced && old.length===next.length){
        const clone=oldSlot.cloneNode(true);clone.hidden=false;clone.inert=true;
        clone.setAttribute("aria-hidden","true");clone.querySelectorAll("[id]").forEach(n=>n.removeAttribute("id"));
        clone.classList.add("stable-turn",forward?"forward":"backward",old.length===1?"portrait":"spread");
        this.clone=clone;this.root.append(clone);this.busy=true;
        this.timer=setTimeout(()=>{this.finish();this.emit("changeState","read")},460);
      }else{
        this.root.classList.add("stable-arrive");
        this.timer=setTimeout(()=>{this.finish();this.emit("changeState","read")},280);
      }
      this.emit("flip",index);
    }
    flipNext(){this.go(this.mode==="portrait"?this.index+1:this.index===0?1:this.index+2)}
    flipPrev(){this.go(this.mode==="portrait"?this.index-1:this.index===this.pages.length-1?this.pages.length-3:this.index===1?0:this.index-2)}
  }
  window.StablePageFlip=StablePageFlip;
})();
