(function(){
"use strict";
function h(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;}
var NS="http://www.w3.org/2000/svg";
function s(t,a,p,txt){var e=document.createElementNS(NS,t);for(var k in a)e.setAttribute(k,a[k]);if(txt!=null)e.textContent=txt;if(p)p.appendChild(e);return e;}
function fmt(v){return (v>=0?"R +":"D +")+Math.abs(v).toFixed(1);}
function cls(v){return v>=0?"r":"d";}
function span(v){return '<span class="'+cls(v)+'">'+fmt(v)+'</span>';}
function nf(n){return n.toLocaleString("en-US");}
var reduce=false;try{reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;}catch(e){}
function readout(){var r=h("div","readout");r.setAttribute("aria-live","polite");return r;}
function hint(before,text){var p=h("p","hint",text);before.parentNode.insertBefore(p,before);return p;}
var redraws=[];var rt;window.addEventListener("resize",function(){clearTimeout(rt);rt=setTimeout(function(){redraws.forEach(function(f){f();});},120);});

/* ---------- shared controls ---------- */
/* Time scrubber: slider + previous/next buttons + optional drag area. */
function scrubber(host,o){
  var wrap=h("div","scrub");
  var prev=h("button",null,"◀");prev.type="button";prev.setAttribute("aria-label","Previous "+(o.unit||"year"));
  var inp=h("input");inp.type="range";inp.min=0;inp.max=o.n-1;inp.step=o.cont?"0.01":"1";inp.setAttribute("aria-label",o.aria||"Choose a year");
  if(o.id)inp.id=o.id;
  var next=h("button",null,"▶");next.type="button";next.setAttribute("aria-label","Next "+(o.unit||"year"));
  var now=h("span","now");now.setAttribute("aria-hidden","true");
  wrap.appendChild(prev);wrap.appendChild(inp);wrap.appendChild(next);wrap.appendChild(now);host.appendChild(wrap);
  var cur=o.value,raf=0;
  function set(v,snap){v=Math.max(0,Math.min(o.n-1,v));if(!o.cont||snap)v=Math.round(v);cur=v;inp.value=v;var k=Math.round(v);now.textContent=o.labels[k];inp.setAttribute("aria-valuetext",o.labels[k]);o.onChange(v);}
  function go(target){target=Math.max(0,Math.min(o.n-1,target));cancelAnimationFrame(raf);if(!o.cont||reduce){set(target,true);return;}var from=cur,t0=null;function step(ts){if(t0===null)t0=ts;var p=Math.min(1,(ts-t0)/480);p=p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;set(from+(target-from)*p);if(p<1)raf=requestAnimationFrame(step);}raf=requestAnimationFrame(step);}
  inp.addEventListener("input",function(){cancelAnimationFrame(raf);set(+inp.value);});
  inp.addEventListener("change",function(){if(o.cont)go(Math.round(+inp.value));});
  prev.addEventListener("click",function(){go(Math.ceil(cur-0.001)-1);});
  next.addEventListener("click",function(){go(Math.floor(cur+0.001)+1);});
  if(o.drag){
    var el=o.drag.el,down=false;el.classList.add("drag");
    var fromEv=function(ev){var v=o.drag.map(ev,el.getBoundingClientRect());if(v!=null&&isFinite(v)){cancelAnimationFrame(raf);set(v);}};
    el.addEventListener("pointerdown",function(ev){down=true;try{el.setPointerCapture(ev.pointerId);}catch(e){}fromEv(ev);});
    el.addEventListener("pointermove",function(ev){if(down||ev.pointerType==="mouse")fromEv(ev);});
    el.addEventListener("pointerup",function(){down=false;if(o.cont)go(Math.round(cur));});
    el.addEventListener("pointerleave",function(ev){if(ev.pointerType==="mouse"&&o.cont&&!down)go(Math.round(cur));});
    el.addEventListener("pointercancel",function(){down=false;});
  }
  set(o.value,true);
  return {set:function(v){cancelAnimationFrame(raf);set(v,true);}};
}
/* Proportional drag mapping for charts whose x axis is not time. */
function propMap(n){return function(ev,rc){return (ev.clientX-rc.left)/rc.width*(n-1);};}
/* Time-axis drag mapping using chart geometry {W,l,r,n}. */
function axisMap(geo){return function(ev,rc){var px=(ev.clientX-rc.left)/rc.width*geo.W;return Math.round((px-geo.l)/((geo.W-geo.l-geo.r)/(geo.n-1)));};}
/* Pick rows: point at, tap, or arrow-key through rows. */
function pickRows(container,rows,onPick,init){
  function pick(i,user){rows.forEach(function(r,j){r.classList.toggle("on",i===j);r.setAttribute("aria-pressed",i===j?"true":"false");});onPick(i,user);}
  rows.forEach(function(r,i){
    r.setAttribute("data-pick","");r.tabIndex=0;r.setAttribute("role","button");
    r.addEventListener("click",function(){pick(i,true);});
    r.addEventListener("focus",function(){pick(i,true);});
    r.addEventListener("pointerenter",function(ev){if(ev.pointerType==="mouse")pick(i,true);});
    r.addEventListener("keydown",function(ev){
      if(ev.key==="ArrowDown"||ev.key==="ArrowRight"){ev.preventDefault();rows[Math.min(rows.length-1,i+1)].focus();}
      else if(ev.key==="ArrowUp"||ev.key==="ArrowLeft"){ev.preventDefault();rows[Math.max(0,i-1)].focus();}
      else if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();pick(i,true);}
    });
  });
  pick(init||0,false);
  return function(i){pick(i,false);};
}

/* ---------- data ---------- */
var YRS=[["2008","Pres."],["2012","Pres."],["2014","Midterm"],["2016","Pres."],["2018","Midterm"],["2020","Pres."],["2022","Midterm"],["2024","Pres."],["2026","Midterm"]];
var M={
 rob:{n:"Robeson",m:[-13.8,-17.4,null,4.3,-15.3,18.6,18.5,27.6,0.4]},
 cam:{n:"Cambria",m:[-0.7,18.0,-9.2,36.8,11.8,37.3,17.0,39.6,13.4]},
 mac:{n:"Macomb",m:[-8.6,-4.0,null,11.5,-3.5,8.1,-5.2,13.7,-3.6]}
};
var KEYS=["rob","cam","mac"];
var NOTE=[
 "Obama carries all three counties. Cambria is the closest, by less than a point.",
 "Robeson and Macomb vote for Obama again. Cambria switches first, backing Romney by 18 points.",
 "Cambria picks Democrat Tom Wolf for governor. This midterm was not collected for Robeson and Macomb.",
 "The flip. All three counties vote for Trump.",
 "A midterm swing back. Robeson and Macomb vote Democratic in the top race. Cambria stays Republican by a smaller margin.",
 "Trump wins all three again. Robeson is 14.3 points more Republican than in 2016.",
 "Macomb picks a Democrat for governor again. Robeson stays about as Republican as in 2020.",
 "The Republican high point in all three counties.",
 "Robeson falls to a 127-vote Republican edge. Cambria stays Republican by 13.4. Macomb elects a Democratic governor but backs the Republican for Senate."
];
function raceName(k,i){if(YRS[i][1]==="Pres.")return "President";if(k==="rob")return i===4?"U.S. House":"U.S. Senate";return "Governor";}

/* ---------- Figure 1: who carried ---------- */
(function(){
  if(!document.getElementById("f1"))return;
  var t1=document.getElementById("f1"),cells=[],heads=[];
  var cap=h("caption",null,"Winning party and margin in the top race");cap.style.cssText="text-align:left;font-weight:700;padding-bottom:6px";t1.appendChild(cap);
  var thead=h("thead"),tr=h("tr");tr.appendChild(h("td"));
  YRS.forEach(function(y,i){var th=h("th",null,y[0]);th.scope="col";th.dataset.i=i;th.appendChild(h("small",null,y[1]));tr.appendChild(th);heads.push(th);});
  thead.appendChild(tr);t1.appendChild(thead);
  var tb=h("tbody");
  KEYS.forEach(function(k){
    var row=h("tr");row.style.setProperty("--c","var(--"+k+")");
    var th=h("th",null,M[k].n);th.scope="row";row.appendChild(th);
    M[k].m.forEach(function(v,i){
      var td=v===null?h("td","na","n/a"):h("td",v>=0?"R":"D",fmt(v));
      if(v!==null)td.setAttribute("aria-label",(v>=0?"Republican by ":"Democrat by ")+Math.abs(v).toFixed(1)+" points");
      td.dataset.i=i;row.appendChild(td);cells.push(td);
    });
    tb.appendChild(row);
  });
  t1.appendChild(tb);
  var box=t1.parentNode,ro=readout();
  hint(box,"Point at or tap a year, or use the slider, to read what happened that election.");
  var holder=h("div");box.parentNode.insertBefore(holder,box.nextSibling);
  var sc=scrubber(holder,{n:9,labels:YRS.map(function(y){return y[0];}),value:8,aria:"Choose an election year",onChange:function(i){
    cells.concat(heads).forEach(function(c){c.classList.toggle("sel",+c.dataset.i===i);});
    var html="<b>"+YRS[i][0]+" · "+(YRS[i][1]==="Pres."?"Presidential":"Midterm")+"</b> "+NOTE[i]+"<ul>";
    KEYS.forEach(function(k){var v=M[k].m[i];html+="<li>"+M[k].n+" ("+raceName(k,i)+"): "+(v===null?"not collected":span(v))+"</li>";});
    ro.innerHTML=html+"</ul>";
  }});
  holder.appendChild(ro);
  cells.concat(heads).forEach(function(c){
    c.addEventListener("click",function(){sc.set(+c.dataset.i);});
    c.addEventListener("pointerenter",function(ev){if(ev.pointerType==="mouse")sc.set(+c.dataset.i);});
  });
})();

/* ---------- Figure 2: presidential shares ---------- */
(function(){
  if(!document.getElementById("f2"))return;
  var P={
   rob:{n:"Robeson",R:[42.7,40.8,50.8,58.9,63.4],D:[56.5,58.2,46.5,40.3,35.8]},
   cam:{n:"Cambria",R:[48.5,58.1,66.5,68.0,69.3],D:[49.2,40.1,29.7,30.7,29.7]},
   mac:{n:"Macomb",R:[44.7,47.3,53.6,53.4,55.9],D:[53.3,51.3,42.1,45.3,42.2]}
  };
  var PY=["2008","2012","2016","2020","2024"],CAND=[["McCain","Obama"],["Romney","Obama"],["Trump","Clinton"],["Trump","Biden"],["Trump","Harris"]];
  var f2=document.getElementById("f2"),W=300,H=210,l=34,r=14,t=22,b=26,geo={W:W,l:l,r:r,n:5},svgs={};
  function x(i){return l+i*(W-l-r)/4;} function y(v){return t+(75-v)/(75-25)*(H-t-b);}
  KEYS.forEach(function(k){var box=h("div");box.style.setProperty("--c","var(--"+k+")");box.appendChild(h("h4",null,P[k].n));var hold=h("div");box.appendChild(hold);f2.appendChild(box);svgs[k]=hold;});
  function draw(i){
    KEYS.forEach(function(k){
      var d=P[k],hold=svgs[k];hold.innerHTML="";
      var svg=s("svg",{viewBox:"0 0 "+W+" "+H,"aria-hidden":"true",focusable:"false"},hold);
      s("rect",{x:x(i)-22,y:t-16,width:44,height:H-t-b+16,rx:6,fill:"var(--band)"},svg);
      [30,50,70].forEach(function(g){s("line",{x1:l,x2:W-r,y1:y(g),y2:y(g),stroke:"var(--rule)","stroke-width":1},svg);s("text",{x:l-6,y:y(g)+4,"text-anchor":"end","font-size":11,fill:"var(--ink-2)"},svg,g+"%");});
      PY.forEach(function(p,j){s("text",{x:x(j),y:H-6,"text-anchor":"middle","font-size":11,"font-weight":j===i?800:400,fill:j===i?"var(--ink)":"var(--ink-2)"},svg,"’"+p.slice(2));});
      [["R","var(--rep)",-10],["D","var(--dem)",18]].forEach(function(pp){
        var arr=d[pp[0]];
        s("path",{d:arr.map(function(v,j){return(j?"L":"M")+x(j)+" "+y(v);}).join(""),fill:"none",stroke:pp[1],"stroke-width":3.5,"stroke-linejoin":"round"},svg);
        arr.forEach(function(v,j){s("circle",{cx:x(j),cy:y(v),r:j===i?6.5:3.5,fill:pp[1],stroke:"var(--surface)","stroke-width":j===i?2:0},svg);});
        var up=d.R[i]>=d.D[i]?(pp[0]==="R"):(pp[0]==="D");
        s("text",{x:Math.min(W-r-20,Math.max(l+20,x(i))),y:y(arr[i])+(up?-11:20),"text-anchor":"middle","font-size":13,"font-weight":800,fill:pp[1],stroke:"var(--surface)","stroke-width":4,"paint-order":"stroke"},svg,pp[0]+" "+arr[i]+"%");
      });
    });
  }
  var ro=readout();
  hint(f2,"Drag across any of the three charts, or use the slider, to compare an election in all three counties.");
  var holder=h("div");f2.parentNode.insertBefore(holder,f2.nextSibling);
  scrubber(holder,{n:5,labels:PY,value:4,aria:"Choose a presidential election",drag:{el:f2,map:function(ev){
    var target=null;KEYS.forEach(function(k){var rc=svgs[k].getBoundingClientRect();if(ev.clientY>=rc.top-30&&ev.clientY<=rc.bottom&&ev.clientX>=rc.left&&ev.clientX<=rc.right)target=rc;});
    return target?axisMap(geo)(ev,target):null;}},
    onChange:function(i){draw(i);
      var html="<b>"+PY[i]+": "+CAND[i][0]+" (R) vs "+CAND[i][1]+" (D)</b><ul>";
      KEYS.forEach(function(k){var d=P[k],ch=i?(d.R[i]-d.R[i-1]):null;html+="<li>"+d.n+": <span class=\"r\">R "+d.R[i]+"%</span>, <span class=\"d\">D "+d.D[i]+"%</span>"+(ch===null?"":" · Republican share "+(ch>=0?"up ":"down ")+Math.abs(ch).toFixed(1)+" from "+PY[i-1])+"</li>";});
      ro.innerHTML=html+"</ul>";}});
  holder.appendChild(ro);
})();

/* diverging bar list helper (returns row elements) */
function diverge(host,rowsData,max,valFmt){
  var hd=h("div","dhead");hd.appendChild(h("span",null,""));var ax=h("div","ax");ax.appendChild(h("span",null,"← Democrat won"));ax.appendChild(h("span",null,"Even"));ax.appendChild(h("span",null,"Republican won →"));hd.appendChild(ax);host.appendChild(hd);
  var out=[];
  rowsData.forEach(function(rw){
    var row=h("div","drow"),lab=h("div","lab",rw[0]);if(rw[2])lab.appendChild(h("small",null,rw[2]));row.appendChild(lab);
    var tr=h("div","dtrack"),v=rw[1],w=rw[3]===true?0:Math.max(0.8,Math.min(50,Math.abs(v)/max*50));
    var bar=h("div","dbar "+(v>=0?"R":"D"));bar.style.width=w+"%";tr.appendChild(bar);
    var lbl=h("span","dval "+cls(v),valFmt?valFmt(rw):fmt(v));
    if(v>=0){lbl.style.left=(50+w)+"%";if(w>34){lbl.style.left="auto";lbl.style.right=(50-w)+"%";lbl.style.color="var(--on)";}}
    else{lbl.style.right=(50+w)+"%";if(w>34){lbl.style.right="auto";lbl.style.left=(50-w)+"%";lbl.style.color="var(--on)";}}
    tr.appendChild(lbl);row.appendChild(tr);host.appendChild(row);out.push(row);
  });
  return out;
}

/* ---------- Figure 3: margin timeline (drag) ---------- */
(function(){
  if(!document.getElementById("f3"))return;
  var f3=document.getElementById("f3");f3.className="";f3.innerHTML="";
  var c3=h("div","chart3");f3.appendChild(c3);
  var geo={W:700,l:56,r:16,n:9},idx=8;
  function draw(){
    c3.innerHTML="";
    var W=Math.max(300,c3.clientWidth||700),narrow=W<560,H=narrow?290:350,l=narrow?44:56,r=16,t=14,b=46;
    geo.W=W;geo.l=l;geo.r=r;
    var svg=s("svg",{viewBox:"0 0 "+W+" "+H,"aria-hidden":"true",focusable:"false"},c3);svg.style.cssText="display:block;width:100%;height:auto";
    function x(i){return l+i*(W-l-r)/8;} function y(v){return t+(45-v)/65*(H-t-b);}
    var bw=(W-l-r)/8;
    s("rect",{x:x(idx)-bw/2,y:t-6,width:bw,height:H-t-b+12,rx:6,fill:"var(--band)"},svg);
    [-20,-10,0,10,20,30,40].forEach(function(k){
      s("line",{x1:l,x2:W-r,y1:y(k),y2:y(k),stroke:k===0?"var(--ink-2)":"var(--rule)","stroke-width":k===0?2:1},svg);
      s("text",{x:l-8,y:y(k)+4,"text-anchor":"end","font-size":narrow?11:13,fill:"var(--ink-2)"},svg,k===0?"Even":(k>0?"R+":"D+")+Math.abs(k));
    });
    YRS.forEach(function(e,i){
      s("text",{x:x(i),y:H-b+20,"text-anchor":"middle","font-size":narrow?11:13,"font-weight":800,fill:i===idx?"var(--ink)":"var(--ink-2)"},svg,narrow?"’"+e[0].slice(2):e[0]);
      s("text",{x:x(i),y:H-b+36,"text-anchor":"middle","font-size":11,fill:"var(--ink-2)"},svg,e[1]==="Pres."?"Pres.":"Mid.");
    });
    KEYS.forEach(function(k){
      var m=M[k].m,d="",pen=false;
      m.forEach(function(v,i){if(v===null){pen=false;return;}d+=(pen?"L":"M")+x(i).toFixed(1)+" "+y(v).toFixed(1);pen=true;});
      s("path",{d:d,fill:"none",stroke:"var(--"+k+")","stroke-width":3.5,"stroke-linejoin":"round"},svg);
      m.forEach(function(v,i){if(v===null)return;s("circle",{cx:x(i),cy:y(v),r:i===idx?8:4.5,fill:"var(--"+k+")",stroke:"var(--surface)","stroke-width":2},svg);});
    });
    var labs=KEYS.filter(function(k){return M[k].m[idx]!==null;}).map(function(k){var v=M[k].m[idx];return {y:y(v),t:M[k].n+" "+fmt(v),k:k};}).sort(function(a,b){return a.y-b.y;});
    for(var i=1;i<labs.length;i++){if(labs[i].y-labs[i-1].y<20)labs[i].y=labs[i-1].y+20;}
    var right=idx<6,lx=right?x(idx)+14:x(idx)-14;
    labs.forEach(function(q){s("text",{x:lx,y:q.y+5,"text-anchor":right?"start":"end","font-size":narrow?12:14,"font-weight":800,fill:"var(--"+q.k+")",stroke:"var(--surface)","stroke-width":4,"paint-order":"stroke"},svg,q.t);});
  }
  var ro=readout(),bars=h("div","div");bars.style.marginTop="12px";
  hint(c3,"Drag across the chart, use the slider, or press ◀ ▶ to move through the elections.");
  scrubber(f3,{n:9,labels:YRS.map(function(y){return y[0];}),value:8,aria:"Choose an election year",drag:{el:c3,map:axisMap(geo)},onChange:function(i){
    idx=i;draw();
    ro.innerHTML="<b>"+YRS[i][0]+" · "+(YRS[i][1]==="Pres."?"Presidential year":"Midterm")+"</b> "+NOTE[i];
    bars.innerHTML="";
    diverge(bars,KEYS.map(function(k){var v=M[k].m[i];return [M[k].n,v===null?0:v,v===null?"not collected":raceName(k,i),v===null];}),45,function(rw){return rw[3]?"n/a":fmt(rw[1]);});
  }});
  f3.appendChild(ro);f3.appendChild(bars);
  redraws.push(draw);
})();

/* ---------- Figure 4: midterm arrows (continuous drag) ---------- */
(function(){
  if(!document.getElementById("f4"))return;
  var host=document.getElementById("f4");
  var MID=["2018","2022","2026"],D4={rob:[-15.3,18.5,0.4],cam:[11.8,17.0,13.4],mac:[-3.5,-5.2,-3.6]},NM={rob:"Robeson",cam:"Cambria",mac:"Macomb"},tt=2;
  function at(a,t){var k=Math.min(a.length-2,Math.floor(t)),f=t-k;return a[k]+(a[k+1]-a[k])*f;}
  function draw(){
    host.innerHTML="";
    var W=Math.max(300,host.clientWidth||700),narrow=W<560,H=narrow?270:230,l=narrow?24:130,r=narrow?24:20,t=narrow?8:30,rowH=narrow?74:62;
    var svg=s("svg",{viewBox:"0 0 "+W+" "+H,"aria-hidden":"true",focusable:"false"},host);svg.style.cssText="display:block;width:100%;height:auto";
    function x(v){return l+(v+20)/(25+20)*(W-l-r);}
    var axY=H-22;
    s("rect",{x:x(-20),y:t-6,width:x(0)-x(-20),height:axY-t,fill:"var(--dem-soft)"},svg);
    s("rect",{x:x(0),y:t-6,width:x(25)-x(0),height:axY-t,fill:"var(--rep-soft)"},svg);
    [-20,-15,-10,-5,0,5,10,15,20,25].forEach(function(k){
      s("line",{x1:x(k),x2:x(k),y1:t-6,y2:axY,stroke:k===0?"var(--ink-2)":"var(--rule)","stroke-width":k===0?2:1},svg);
      if(!narrow&&k%5===0&&k!==25||narrow&&k%10===0)s("text",{x:x(k),y:axY+16,"text-anchor":"middle","font-size":12,fill:"var(--ink-2)","font-weight":k===0?700:400},svg,k===0?"Even":(k>0?"R+":"D+")+Math.abs(k));
    });
    if(!narrow){s("text",{x:x(-10),y:t-12,"text-anchor":"middle","font-size":12,"font-weight":700,fill:"var(--dem-text)"},svg,"← Democrat won");s("text",{x:x(12.5),y:t-12,"text-anchor":"middle","font-size":12,"font-weight":700,fill:"var(--rep-text)"},svg,"Republican won →");}
    var prev=tt<0.001?null:(Math.abs(tt-Math.round(tt))<0.001?Math.round(tt)-1:Math.floor(tt));
    ["rob","cam","mac"].forEach(function(k,i){
      var m=D4[k],cur=at(m,tt),cy=t+16+i*rowH+(narrow?32:0),c="var(--"+k+")",b=x(cur);
      if(narrow)s("text",{x:l+2,y:cy-32,"font-size":14,"font-weight":800,fill:c},svg,NM[k]);
      else s("text",{x:l-12,y:cy+5,"text-anchor":"end","font-size":15,"font-weight":800,fill:c},svg,NM[k]);
      var lab=fmt(cur);
      if(prev!==null){
        var a=x(m[prev]),dir=b<a?-1:1,shift=cur-m[prev];
        s("circle",{cx:a,cy:cy,r:7,fill:"var(--other)",stroke:"var(--surface)","stroke-width":2},svg);
        if(Math.abs(b-a)>14){
          s("line",{x1:a,x2:b-dir*9,y1:cy,y2:cy,stroke:c,"stroke-width":k==="rob"?6:4,"stroke-linecap":"round"},svg);
          s("path",{d:"M"+(b-dir*12)+" "+(cy-8)+" L"+(b+dir*1)+" "+cy+" L"+(b-dir*12)+" "+(cy+8)+"Z",fill:c},svg);
        }else s("circle",{cx:b,cy:cy,r:6,fill:c},svg);
        if(Math.abs(shift)>=0.05)lab=Math.abs(shift).toFixed(1)+" pts toward "+(shift<0?"D":"R");
      }else s("circle",{cx:b,cy:cy,r:8,fill:c,stroke:"var(--surface)","stroke-width":2},svg);
      var half=lab.length*3.8,mid=Math.min(W-r-half-4,Math.max(l+half+4,prev!==null?(x(m[prev])+b)/2:b));
      s("text",{x:mid,y:cy-14,"text-anchor":"middle","font-size":13,"font-weight":800,fill:"var(--ink)",stroke:"var(--surface)","stroke-width":4,"paint-order":"stroke"},svg,lab);
    });
  }
  var ro=readout(),TXT=[
    "<b>2018 midterm.</b> Robeson "+span(-15.3)+" (U.S. House), Cambria "+span(11.8)+" (governor), Macomb "+span(-3.5)+" (governor). Press ▶ to see what changed by 2022.",
    "<b>2018 to 2022.</b> Robeson swung 33.8 points toward Republicans (note: 2018 is a House race, 2022 a Senate race). Cambria moved 5.2 toward Republicans. Macomb moved 1.7 toward Democrats.",
    "<b>2022 to 2026.</b> Robeson moved 18.1 points toward Democrats. Cambria moved 3.6 toward Democrats and Macomb 1.6 toward Republicans, both close to where they were. Only Robeson broke the pattern."
  ];
  hint(host,"Drag across the chart or use the slider to move between the 2018, 2022 and 2026 midterms and watch each county shift.");
  var holder=h("div"),kr=host.nextElementSibling||host;kr.parentNode.insertBefore(holder,kr.nextSibling);
  scrubber(holder,{n:3,labels:MID,value:2,cont:true,unit:"midterm",aria:"Choose a midterm year",drag:{el:host,map:propMap(3)},onChange:function(v){tt=v;draw();ro.innerHTML=TXT[Math.round(v)];}});
  holder.appendChild(ro);
  redraws.push(draw);
})();

/* ---------- Figure 5: votes 2022 -> 2026 (continuous drag) ---------- */
(function(){
  if(!document.getElementById("f5"))return;
  var CH=[
   {k:"rob",n:"Robeson (U.S. Senate)",d:[10736,14488],r:[15732,14615]},
   {k:"cam",n:"Cambria (governor)",d:[22795,20582],r:[32347,27082]},
   {k:"mac",n:"Macomb (governor)",d:[199277,213325],r:[179258,198261]}
  ];
  var f5=document.getElementById("f5");f5.innerHTML="";var parts=[];
  CH.forEach(function(c){
    var box=h("div");box.style.setProperty("--c","var(--"+c.k+")");box.appendChild(h("h4",null,c.n));
    var max=Math.max(c.d[0],c.d[1],c.r[0],c.r[1]),bs={};
    [["Democratic","d","var(--dem)"],["Republican","r","var(--rep)"]].forEach(function(p){
      var row=h("div","row");row.appendChild(h("span",null,p[0]));
      var tr=h("div","atrack"),bar=h("div","abar");bar.style.background=p[2];tr.appendChild(bar);row.appendChild(tr);box.appendChild(row);bs[p[1]]=bar;
    });
    function pc(a){var v=(a[1]-a[0])/a[0]*100;return (v>=0?"+":"−")+Math.abs(v).toFixed(1)+"%";}
    box.appendChild(h("p",null,"From 2022 to 2026: Democratic "+pc(c.d)+", Republican "+pc(c.r)+"."));
    parts.push({c:c,max:max,bs:bs});f5.appendChild(box);
  });
  var ro=readout();
  hint(f5,"Drag across the bars or use the slider to go from 2022 to 2026 and watch each party's vote grow or shrink.");
  var holder=h("div");f5.parentNode.insertBefore(holder,f5.nextSibling);
  scrubber(holder,{n:2,labels:["2022","2026"],value:1,cont:true,unit:"election",aria:"Move between 2022 and 2026",drag:{el:f5,map:propMap(2)},onChange:function(t){
    parts.forEach(function(p){["d","r"].forEach(function(q){var a=p.c[q],v=a[0]+(a[1]-a[0])*t;p.bs[q].style.width=(v/p.max*100)+"%";p.bs[q].textContent=nf(Math.round(v));});});
    ro.innerHTML=t<0.5?"<b>2022 midterm.</b> Robeson: Democrat 10,736, Republican 15,732. Cambria: Democrat 22,795, Republican 32,347. Macomb: Democrat 199,277, Republican 179,258."
      :"<b>2026 midterm.</b> In Robeson Democratic votes rose by 3,752 and Republican votes fell by 1,117. These totals cannot show who switched and who was new. In Cambria both parties lost votes, Republicans more. In Macomb both gained, Republicans more.";
  }});
  holder.appendChild(ro);
})();

/* horizontal bars helper (returns rows) */
function hbars(host,rows,max){
  return rows.map(function(r){
    var row=h("div","hb");row.style.setProperty("--c",r.c);
    var lab=h("div","lab",r.n);if(r.sub)lab.appendChild(h("small",null,r.sub));row.appendChild(lab);
    var tr=h("div","htrack"),f=h("div","hfill",r.label);f.style.width=Math.max(12,r.v/max*100)+"%";tr.appendChild(f);row.appendChild(tr);host.appendChild(row);
    return row;
  });
}
function explore(host,rows,texts,init,hintText){
  var ro=readout();host.parentNode.insertBefore(ro,host.nextSibling);
  hint(host,hintText||"Point at or tap a row to see the details.");
  return pickRows(host,rows,function(i){ro.innerHTML=texts[i];},init);
}

/* ---------- Figure 6: turnout ---------- */
(function(){
  if(!document.getElementById("f6"))return;
  var f6=document.getElementById("f6");
  var rows=hbars(f6,[
   {n:"Robeson County",sub:"30,339 of 78,129",v:38.8,label:"38.8%",c:"var(--rob)"},
   {n:"North Carolina",sub:"4,242,667 of 7,885,046",v:53.8,label:"53.8%",c:"var(--other)"},
   {n:"Cambria County",sub:"48,804 of 86,186",v:56.6,label:"56.6%",c:"var(--cam)"},
   {n:"Macomb County",sub:"422,612 of 734,542",v:57.5,label:"57.5%",c:"var(--mac)"}
  ],100);
  explore(f6,rows,[
   "<b>Robeson: 38.8%.</b> 30,339 of 78,129 registered voters cast a ballot, 15 points below North Carolina as a whole. About 6 in 10 registered voters did not cast a ballot.",
   "<b>North Carolina: 53.8%.</b> 4,242,667 of 7,885,046 registered voters statewide.",
   "<b>Cambria: 56.6%.</b> 48,804 of 86,186 registered voters, down from 65.7% in the 2022 midterm.",
   "<b>Macomb: 57.5%.</b> 422,612 of 734,542 registered voters."
  ],0);
})();

/* stacked bars helper (returns non-group rows) */
function stacked(host,rows){
  var out=[],segs=[];
  rows.forEach(function(r){
    if(r.group){var g=h("div","sgroup",r.group);g.style.setProperty("--c","var(--"+r.c+")");host.appendChild(g);return;}
    var row=h("div","srow"),lab=h("div","lab",r.n);if(r.sub)lab.appendChild(h("small",null,r.sub));row.appendChild(lab);
    var bar=h("div","sbar"),aria=[];
    r.parts.forEach(function(p){var pc=p[1].toFixed(1)+"%",d=h("div",p[0]);d.style.flex="0 0 calc("+p[1]+"% - 2px)";bar.appendChild(d);segs.push([d,p[2]+" "+pc,pc]);aria.push(p[2]+" "+pc);});
    bar.setAttribute("aria-hidden","true");
    var wrap=h("div");wrap.style.minWidth="0";wrap.appendChild(bar);wrap.appendChild(h("small","svals",aria.join(" · ")));
    row.appendChild(wrap);host.appendChild(row);out.push(row);
  });
  /* Show the longest label that fits its segment; every value is also written under the bar. */
  function fit(){segs.forEach(function(q){var d=q[0],r=document.createRange();[q[1],q[2],""].some(function(s){d.textContent=s;if(!s)return true;r.selectNodeContents(d);return r.getBoundingClientRect().width<=d.clientWidth-6;});});}
  fit();redraws.push(fit);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fit);
  return out;
}

/* ---------- Figure 8: Robeson registration (slider + rows) ---------- */
(function(){
  if(!document.getElementById("f8"))return;
  var REG=[["Nov. 3, 2012",54136,8586,12408,75240],["Nov. 5, 2016",50748,9559,15436,75920],["Oct. 31, 2020",42591,11805,21698,76408],["Nov. 5, 2022",36335,12903,22336,71792],["Nov. 2, 2024",33475,15597,29255,78951],["Nov. 14, 2026",29686,16444,32043,78440]];
  var f8=document.getElementById("f8");
  var rows=stacked(f8,REG.map(function(r){var D=r[1]/r[4]*100,R=r[2]/r[4]*100,U=r[3]/r[4]*100,O=100-D-R-U;return {n:r[0].replace(/^[A-Za-z]+\.? \d+, /,""),parts:[["D",D,"D"],["U",U,"Unaff."],["O",O,"Other"],["R",R,"R"]]};}));
  var f8t=document.getElementById("f8t");
  REG.forEach(function(r){var tr=h("tr"),th=h("th",null,r[0]);th.scope="row";tr.appendChild(th);[r[1],r[2],r[3],r[4]].forEach(function(v){tr.appendChild(h("td","n",nf(v)));});tr.appendChild(h("td","n",(r[1]/r[2]).toFixed(1)+" to 1"));f8t.appendChild(tr);});
  var texts=REG.map(function(r,i){var p=function(v){return (v/r[4]*100).toFixed(1)+"%";};
    var t="<b>"+r[0]+":</b> <span class=\"d\">Democrats "+nf(r[1])+" ("+p(r[1])+")</span>, <span class=\"r\">Republicans "+nf(r[2])+" ("+p(r[2])+")</span>, unaffiliated "+nf(r[3])+" ("+p(r[3])+"). Democrats outnumbered Republicans "+(r[1]/r[2]).toFixed(1)+" to 1.";
    if(i)t+=" Since "+REG[i-1][0].slice(-4)+": Democrats "+(r[1]-REG[i-1][1]>=0?"+":"−")+nf(Math.abs(r[1]-REG[i-1][1]))+", Republicans "+(r[2]-REG[i-1][2]>=0?"+":"−")+nf(Math.abs(r[2]-REG[i-1][2]))+".";
    if(i===5)t+=" Unaffiliated voters are now the largest group.";
    return t;});
  var sc,ro=readout();
  hint(f8,"Drag the slider or tap a year to see how Robeson's voter rolls changed.");
  var pickFn=pickRows(f8,rows,function(i,user){ro.innerHTML=texts[i];if(user&&sc)sc.set(i);},5);
  var holder=h("div");f8.parentNode.insertBefore(holder,f8.nextSibling);
  sc=scrubber(holder,{n:6,labels:REG.map(function(r){return r[0].slice(-4);}),value:5,aria:"Choose a registration year",onChange:function(i){pickFn(i);ro.innerHTML=texts[i];}});
  holder.appendChild(ro);
})();

/* ---------- Figure 9: party on paper vs vote ---------- */
(function(){
  if(!document.getElementById("f9"))return;
  function vote(d,r){return [["D",d,"D"],["O",Math.max(0,100-d-r),"Other"],["R",r,"R"]];}
  var f9=document.getElementById("f9");
  var rows=stacked(f9,[
   {group:"Robeson, 2016",c:"rob"},
   {n:"Registered voters",parts:vote(66.8,12.6)},
   {n:"Vote for president",parts:vote(46.5,50.8)},
   {group:"Robeson, 2026",c:"rob"},
   {n:"Registered voters",parts:vote(37.8,21.0)},
   {n:"Vote for U.S. Senate",parts:vote(48.6,49.0)},
   {n:"Vote for sheriff",parts:vote(74.6,24.8)},
   {group:"Cambria, 2026",c:"cam"},
   {n:"Registered voters",parts:vote(34.2,54.0)},
   {n:"Vote for governor",parts:vote(42.4,55.8)},
   {group:"Macomb, 2026",c:"mac"},
   {n:"Straight-party ballots",sub:"gray: no straight major-party ballot",parts:vote(32.0,29.2)},
   {n:"Vote for governor",parts:vote(51.0,47.4)},
   {n:"Vote for U.S. Senate",parts:vote(48.2,49.9)}
  ]);
  explore(f9,rows,[
   "<b>Robeson, November 2016:</b> 66.8% of registered voters were Democrats and only 12.6% Republicans.",
   "<b>Robeson, 2016 president:</b> Trump still won the county 50.8% to 46.5%. The Democratic share of the vote was 20.3 points below the Democratic share of registration.",
   "<b>Robeson, November 2026:</b> 37.8% Democrats, 21.0% Republicans. Unaffiliated voters (40.9%, part of the gray) are now the largest group.",
   "<b>Robeson, 2026 U.S. Senate:</b> an almost even split. Whatley (R) 49.0%, Cooper (D) 48.6%.",
   "<b>Robeson, 2026 sheriff:</b> on the same ballots, the Democratic sheriff got 74.6%, about twice the Democratic share of registration.",
   "<b>Cambria, November 2026:</b> 54.0% Republicans and 34.2% Democrats. Registration now matches how the county votes.",
   "<b>Cambria, 2026 governor:</b> Shapiro (D) got 42.4%, 8.2 points more than the Democratic share of registration.",
   "<b>Macomb, 2026:</b> Michigan has no party registration. 32.0% of ballots were straight Democratic, 29.2% straight Republican, and 38.8% neither.",
   "<b>Macomb, 2026 governor:</b> Benson (D) won the county 51.0% to 47.4%.",
   "<b>Macomb, 2026 U.S. Senate:</b> Rogers (R) won the county 49.9% to 48.2%. The county split between governor and Senate."
  ],1);
})();

/* ---------- Figures 10, 11, 14: race-by-race bars ---------- */
function raceFig(id,data,init,valFmt){if(!document.getElementById(id))return;
  var host=document.getElementById(id);
  var rows=diverge(host,data,50,valFmt);
  explore(host,rows,data.map(function(d){return "<b>"+d[0]+":</b> "+d[3];}),init,"Point at or tap a race to see the candidates and vote counts.");
}
raceFig("f10",[
 ["Sheriff",-49.8,"Wilkins (D) vs Dimery (R)","Wilkins (D) 21,993 (74.6%) · Dimery (R) 7,313 (24.8%). Wilkins won by 14,680 votes."],
 ["Commission, District 8",-12.8,"Ferguson (D) vs Herndon (R)","Ferguson (D) 2,337 · Herndon (R) 1,808. The Republican incumbent, who had switched parties in 2025, lost by 529 votes."],
 ["N.C. Supreme Court",-0.3,"Earls (D) vs Stevens (R)","Earls (D) 14,734 · Stevens (R) 14,631. Earls carried the county by 103 votes."],
 ["Commission, District 6",-0.06,"Cox (D) vs Edge (R), under protest","Cox (D) 2,417 · Edge (R) 2,414. Three votes apart. Both candidates filed protests, now before the state board. No ruling found as of December 3."],
 ["U.S. Senate",0.4,"Whatley (R) vs Cooper (D)","Whatley (R) 14,615 (49.0%) · Cooper (D) 14,488 (48.6%). Whatley won the county by 127 votes; Cooper won statewide with 58.8%."],
 ["State House 47",7.9,"Lowery (R) vs Hooper (D)","Lowery (R) 11,284 · Hooper (D) 9,640. Lowery won by 1,644 votes."],
 ["State House 46",16.6,"Jones (R) vs Newton (D)","Jones (R) 5,047 · Newton (D) 3,614. Jones won by 1,433 votes."],
 ["State Senate 24",17.3,"Britt (R) vs Hamm (D), county part","Britt (R) 17,430 · Hamm (D) 12,289 in Robeson. A recount confirmed a 225-vote district-wide win, and Hamm’s campaign conceded."]
],4,function(rw){return rw[1]===-0.06?"D by 3 votes":fmt(rw[1]);});
raceFig("f11",[
 ["State House 72",-17.5,"Burns (D) vs Rice (R)","Burns (D) 13,346 (58.4%) · Rice (R) 9,348 (40.9%). Burns won a 10th term by 3,998 votes in a district Trump won by 31 points in 2024."],
 ["Governor",13.4,"Garrity (R) vs Shapiro (D)","Garrity (R) 27,082 (55.8%) · Shapiro (D) 20,582 (42.4%). Shapiro won statewide with 60.6%."],
 ["U.S. House 13",26.9,"Joyce (R) vs Farnham (D)","Joyce (R) 30,763 (63.4%) · Farnham (D) 17,700 (36.5%) in Cambria."]
],0);
raceFig("f14",[
 ["County executive",-22.8,"Hackel (D) vs Moore (R)","Hackel (D) 251,442 · Moore (R) 157,992. Hackel's fifth win, by 93,450 votes."],
 ["U.S. House 10, Macomb part",-7.5,"Hines (D) vs Bouchard (R)","Hines (D) 163,881 · Bouchard (R) 140,474 in the Macomb part. Hines won the seat, previously held by Republican John James (Wikipedia)."],
 ["State House 58",-5.3,"Manetta (D) vs Robinson (R)","Manetta (D) 21,070 · Robinson (R) 18,952. Manetta won by 2,118 votes."],
 ["Governor",-3.6,"Benson (D) vs James (R)","Benson (D) 213,325 (51.0%) · James (R) 198,261 (47.4%). Benson won statewide with 54.6%."],
 ["Secretary of state",-0.24,"Gilchrist (D) vs Forlini (R)","Gilchrist (D) 202,784 · Forlini (R) 201,781. A 1,003-vote margin."],
 ["Attorney general",-0.19,"Savit (D) vs Lloyd (R)","Savit (D) 199,306 · Lloyd (R) 198,542. A 764-vote margin."],
 ["U.S. Senate",1.8,"Rogers (R) vs El-Sayed (D)","Rogers (R) 209,039 (49.9%) · El-Sayed (D) 201,595 (48.2%). El-Sayed won statewide."],
 ["U.S. House 9, Macomb part",26.0,"McClain (R) vs Pooley (D)","McClain (R) 63,010 · Pooley (D) 36,546 in the Macomb part of the district."]
],3,function(rw){return rw[1]===-0.24?"D by 1,003 votes":rw[1]===-0.19?"D by 764 votes":fmt(rw[1]);});

/* ---------- Figure 12: Burns vs top Democrat (drag) ---------- */
(function(){
  if(!document.getElementById("f12"))return;
  var host=document.getElementById("f12");host.classList.add("chart12");
  var W=640,H=260,l=46,r=150,t=16,b=30,geo={W:W,l:l,r:r,n:5};
  var yrs=["2018","2020","2022","2024","2026"],B=[52.4,52.7,54.2,51.2,58.4],T=[43.4,30.7,40.6,29.7,42.4],TN=["Wolf","Biden","Shapiro","Harris","Shapiro"];
  function x(i){return l+i*(W-l-r)/4;} function y(v){return t+(65-v)/(65-25)*(H-t-b);}
  var cv=h("div");host.appendChild(cv);
  function draw(sel){
    cv.innerHTML="";
    var svg=s("svg",{viewBox:"0 0 "+W+" "+H,"aria-hidden":"true",focusable:"false"},cv);svg.style.cssText="display:block;width:100%;height:auto";
    s("rect",{x:x(sel)-40,y:t-10,width:80,height:H-t-b+10,rx:8,fill:"var(--band)"},svg);
    [30,40,50,60].forEach(function(g){s("line",{x1:l,x2:W-r,y1:y(g),y2:y(g),stroke:g===50?"var(--ink-2)":"var(--rule)","stroke-width":g===50?1.5:1,"stroke-dasharray":g===50?"5 4":""},svg);s("text",{x:l-8,y:y(g)+4,"text-anchor":"end","font-size":13,fill:"var(--ink-2)"},svg,g+"%");});
    yrs.forEach(function(yr,i){s("text",{x:x(i),y:H-8,"text-anchor":"middle","font-size":13,"font-weight":800,fill:i===sel?"var(--ink)":"var(--ink-2)"},svg,yr);});
    s("line",{x1:x(sel),x2:x(sel),y1:y(B[sel])+7,y2:y(T[sel])-7,stroke:"var(--ink)","stroke-width":2,"stroke-dasharray":"3 3"},svg);
    s("text",{x:x(sel)+10,y:(y(B[sel])+y(T[sel]))/2+4,"font-size":13,"font-weight":800,fill:"var(--ink)",stroke:"var(--surface)","stroke-width":4,"paint-order":"stroke"},svg,"+"+(B[sel]-T[sel]).toFixed(1)+" pts");
    [[B,"var(--dem)","Burns, 72nd District",3.5,""],[T,"var(--other)","Top Democrat, county",3,"6 5"]].forEach(function(L){
      s("path",{d:L[0].map(function(v,i){return(i?"L":"M")+x(i)+" "+y(v);}).join(""),fill:"none",stroke:L[1],"stroke-width":L[3],"stroke-dasharray":L[4]},svg);
      L[0].forEach(function(v,i){s("circle",{cx:x(i),cy:y(v),r:i===sel?7.5:5,fill:L[1],stroke:"var(--surface)","stroke-width":2},svg);s("text",{x:x(i),y:y(v)-12,"text-anchor":"middle","font-size":i===sel?14:12,"font-weight":800,fill:"var(--ink)",stroke:"var(--surface)","stroke-width":4,"paint-order":"stroke"},svg,v+"%");});
      s("text",{x:x(4)+14,y:y(L[0][4])+4,"font-size":13,"font-weight":800,fill:L[1]},svg,L[2]);
    });
  }
  var ro=readout();
  hint(host,"Drag across the chart or use the slider to compare Burns with the top Democrat each year.");
  var holder=h("div");host.appendChild(holder);
  scrubber(holder,{n:5,labels:yrs,value:4,aria:"Choose an election year",drag:{el:cv,map:axisMap(geo)},onChange:function(i){
    draw(i);ro.innerHTML="<b>"+yrs[i]+":</b> Burns got "+B[i]+"% in the 72nd District. "+TN[i]+", the top Democrat on the ballot, got "+T[i]+"% countywide. Burns ran "+(B[i]-T[i]).toFixed(1)+" points ahead."+(i===3?" Burns won by only 929 votes that year.":"");
  }});
  holder.appendChild(ro);
})();

/* ---------- Figure 13: Cambria registration lead ---------- */
(function(){
  if(!document.getElementById("f13"))return;
  var f13=document.getElementById("f13");
  var rows=hbars(f13,[
   {n:"April 2024",sub:"43,780 R · 31,863 D",v:11917,label:"R +11,917",c:"var(--rep)"},
   {n:"November 2026",sub:"46,547 R · 29,441 D",v:17106,label:"R +17,106",c:"var(--rep)"}
  ],20000);
  explore(f13,rows,[
   "<b>April 29, 2024:</b> 43,780 Republicans and 31,863 Democrats, a Republican lead of 11,917 voters.",
   "<b>November 16, 2026:</b> 46,547 Republicans and 29,441 Democrats. The lead grew by 5,189 to 17,106, while the Republican margin for governor shrank from R +17.0 (2022) to R +13.4."
  ],1);
})();

/* ---------- Figure 15: Hackel (slider + rows) ---------- */
(function(){
  if(!document.getElementById("f15"))return;
  var f15=document.getElementById("f15"),Y=["2010","2014","2018","2022","2026"],V=[65.8,69.0,67.2,61.5,61.4],VOTES=["174,245","179,041","231,389","229,940","251,442"];
  var rows=hbars(f15,Y.map(function(y,i){return {n:y,sub:VOTES[i]+" votes",v:V[i],label:V[i].toFixed(1)+"%",c:"var(--dem)"};}),100);
  var texts=Y.map(function(y,i){var t="<b>"+y+":</b> Hackel won with "+V[i].toFixed(1)+"% ("+VOTES[i]+" votes)";if(i)t+=", "+(V[i]-V[i-1]>=0?"up ":"down ")+Math.abs(V[i]-V[i-1]).toFixed(1)+" points from "+Y[i-1];t+=".";if(i===4)t+=" Benson, the Democrat for governor, got 213,325 votes in Macomb, about 38,000 fewer.";return t;});
  var sc,ro=readout();
  hint(f15,"Drag the slider or tap a year.");
  var pickFn=pickRows(f15,rows,function(i,user){ro.innerHTML=texts[i];if(user&&sc)sc.set(i);},4);
  var holder=h("div");f15.parentNode.insertBefore(holder,f15.nextSibling);
  sc=scrubber(holder,{n:5,labels:Y,value:4,aria:"Choose an election year",onChange:function(i){pickFn(i);ro.innerHTML=texts[i];}});
  holder.appendChild(ro);
})();

/* ---------- County profiles ---------- */
(function(){
  var CR="https://censusreporter.org/profiles/";
  var P={
   rob:{name:"Robeson",cr:CR+"05000US37155-robeson-county-nc/",
    tiles:[["118,624","people (2024)"],["36.4","median age"],["$45,740","median household income"],["16.5%","adults with a bachelor's degree or more"],["78,440","registered voters"],["38.8%","voted in 2026"]],
    ages:[14,15,13,11,13,11,12,8,3],
    race:[["American Indian",37,"--k1"],["Black",24,"--k2"],["White",23,"--k3"],["Hispanic (any race)",12,"--k4"],["Two or more races",4,"--k5"],["Asian",1,"--k6"]],
    edu:[18,38,27,11,5],inc:[55,29,14,2],
    reg:{title:"Voter registration by party, Nov. 14, 2026",parts:[["Democratic",29686,"--dem"],["Unaffiliated",32043,"--una"],["Libertarian and Green",267,"--other"],["Republican",16444,"--rep"]],total:78440,
      extra:{title:"Registered voters by race, Nov. 14, 2026",parts:[["American Indian",25561,"--k1"],["Black",18398,"--k2"],["White",19914,"--k3"],["Other, multiracial, Asian or Pacific Islander",4578,"--k5"],["Not stated",9989,"--k6"]],total:78440,note:"3,036 registered voters identify as Hispanic (any race). 39,065 are women, 31,560 men and 7,815 did not state."}},
    facts:[["County seat","Lumberton"],["Land area","947.3 sq mi"],["People per sq mi","125.2"],["Households","44,345"],["Below poverty line","23.6%"],["Per capita income","$22,675"],["High school grad or higher","81.8%"],["Foreign-born","7.1%"],["Veterans","5,077"],["Homes owner-occupied","67%"],["Median home value","$104,000"],["Women","52%"]],
    dist:[["U.S. House","7th and 8th districts","Both won by Republicans in 2026: Rouzer (7th), Harris (8th)"],["N.C. Senate","24th district","Britt (R) won by 225 votes; recount confirmed"],["N.C. House","46th and 47th districts","Jones (R) and Lowery (R) re-elected"],["County commission","8 members, single-member districts","Two Republican incumbents lost in 2026; a third seat is before the state board"]],
    vsrc:'<a href="https://vt.ncsbe.gov/RegStat/Results/?date=11/14/2026">N.C. State Board of Elections registration statistics</a>; turnout from <a href="https://er.ncsbe.gov/enr/20261103/data/county.txt">N.C. State Board of Elections</a>; districts from <a href="https://er.ncsbe.gov/enr/20261103/data/results_78.txt">2026 Robeson results</a> and <a href="https://en.wikipedia.org/wiki/Robeson_County,_North_Carolina">Wikipedia</a>'},
   cam:{name:"Cambria",cr:CR+"05000US42021-cambria-county-pa/",
    tiles:[["130,108","people (2024)"],["45.8","median age"],["$61,786","median household income"],["25.4%","adults with a bachelor's degree or more"],["86,151","registered voters"],["56.6%","voted in 2026"]],
    ages:[10,12,11,10,12,12,16,11,6],
    race:[["White",89,"--k3"],["Two or more races",5,"--k5"],["Black",3,"--k2"],["Hispanic (any race)",2,"--k4"],["Asian",1,"--k6"]],
    edu:[5,43,27,15,10],inc:[40,33,23,4],
    reg:{title:"Voter registration by party, Nov. 16, 2026",parts:[["Democratic",29441,"--dem"],["No affiliation",8029,"--una"],["Other parties",2134,"--other"],["Republican",46547,"--rep"]],total:86151},
    facts:[["County seat","Ebensburg"],["Largest city","Johnstown"],["Land area","688 sq mi"],["People per sq mi","189.1"],["Households","58,011"],["Below poverty line","14.7%"],["Per capita income","$34,126"],["High school grad or higher","95.5%"],["Foreign-born","0.9%"],["Veterans","8,868"],["Homes owner-occupied","77%"],["Median home value","$127,200"]],
    dist:[["U.S. House","13th district (whole county)","Joyce (R) re-elected"],["Pa. Senate","35th district (whole county)","Wayne Langerholc (R); no Cambria state Senate race on the 2026 county results"],["Pa. House","71st, 72nd and 73rd districts","Rigby (R) and Kephart (R) unopposed; Burns (D) re-elected"],["County commissioners","3 members","Republican majority"]],
    vsrc:'<a href="https://www.pollcheck.com/registration/pennsylvania/">PollCheck, from Pa. Department of State counts</a>; turnout from <a href="https://results.enr.clarityelections.com/PA/Cambria/127572/web.345435/#/summary">Cambria County</a>; districts from <a href="https://en.wikipedia.org/wiki/Cambria_County,_Pennsylvania">Wikipedia</a> and <a href="https://en.wikipedia.org/wiki/Pennsylvania%27s_13th_congressional_district">Pa. 13th district</a>'},
   mac:{name:"Macomb",cr:CR+"05000US26099-macomb-county-mi/",
    tiles:[["886,175","people (2024)"],["41.4","median age"],["$77,702","median household income"],["28.3%","adults with a bachelor's degree or more"],["734,542","registered voters"],["57.5%","voted in 2026"]],
    ages:[11,12,13,14,12,14,13,9,4],
    race:[["White",72,"--k3"],["Black",13,"--k2"],["Asian",6,"--k6"],["Two or more races",5,"--k5"],["Hispanic (any race)",3,"--k4"]],
    edu:[9,28,34,18,10],inc:[31,30,30,8],
    reg:{title:"Straight-party ballots, 2026 (Michigan has no party registration)",parts:[["Straight Democratic",135404,"--dem"],["No straight major-party ballot",163880,"--other"],["Straight Republican",123328,"--rep"]],total:422612},
    facts:[["County seat","Mount Clemens"],["Largest city","Warren"],["Land area","479.4 sq mi"],["People per sq mi","1,848.7"],["Households","362,586"],["Below poverty line","11%"],["Per capita income","$40,772"],["High school grad or higher","90.6%"],["Foreign-born","12.5%"],["Veterans","35,742"],["Homes owner-occupied","74%"],["Median home value","$266,500"]],
    dist:[["U.S. House","9th and 10th districts","McClain (R) carried the 9th; Hines (D) won the 10th, previously Republican-held"],["Mich. Senate","Parts of districts 9, 10, 11, 12, 24 and 25",""],["Mich. House","Parts of districts 11–14, 57–63, 65 and 66","Manetta (D) won the 58th"],["County government","County executive and 13-member board","Executive Mark Hackel (D); board 8 Republicans, 5 Democrats"]],
    vsrc:'<a href="https://macombgovdocs.org/clerk/pdfs/elect-2026-11-03-official-summary-results.pdf">Macomb County Clerk official 2026 results</a> (registered voters, straight-party ballots, legislative districts); <a href="https://en.wikipedia.org/wiki/Michigan%27s_10th_congressional_district">Mich. 10th</a> and <a href="https://en.wikipedia.org/wiki/Michigan%27s_9th_congressional_district">9th district</a> pages; <a href="https://en.wikipedia.org/wiki/Macomb_County,_Michigan">Wikipedia, Macomb County</a>'}
  };
  var AGE=["0–9","10–19","20–29","30–39","40–49","50–59","60–69","70–79","80+"];
  var EDU=[["No high school diploma","--k6"],["High school","--k5"],["Some college","--k2"],["Bachelor's","--k1"],["Graduate degree","--k8"]];
  var INC=[["Under $50K","--k6"],["$50K–$100K","--k5"],["$100K–$200K","--k1"],["Over $200K","--k8"]];
  function seg(host,title,parts,fmtV){
    host.appendChild(h("h4",null,title));
    var tot=parts.reduce(function(a,p){return a+p[1];},0),bar=h("div","pseg"),aria=[];
    parts.forEach(function(p){var pc=p[1]/tot*100,d=h("div",null,pc>=10?Math.round(pc)+"%":"");d.style.flex="0 0 calc("+pc+"% - 2px)";d.style.background="var("+p[2]+")";if(p[2]==="--una")d.style.color="#1b1400";bar.appendChild(d);aria.push(p[0]+" "+fmtV(p,pc));});
    bar.setAttribute("role","img");bar.setAttribute("aria-label",title+": "+aria.join(", "));host.appendChild(bar);
    var ul=h("ul","plegend");ul.setAttribute("aria-hidden","true");
    parts.forEach(function(p){var pc=p[1]/tot*100,li=h("li");var sw=h("i");sw.style.setProperty("--k","var("+p[2]+")");li.appendChild(sw);li.appendChild(h("span",null,p[0]));li.appendChild(h("b",null,fmtV(p,pc)));ul.appendChild(li);});
    host.appendChild(ul);
  }
  var pct=function(p){return p[1]+"%";},cnt=function(p,pc){return nf(p[1])+" ("+pc.toFixed(1)+"%)";};
  KEYS.forEach(function(k){
    var d=P[k],host=document.querySelector('.pbody[data-county="'+k+'"]');if(!host)return;
    var tiles=h("div","ptiles");d.tiles.forEach(function(t){var e=h("div","ptile");e.appendChild(h("b",null,t[0]));e.appendChild(h("span",null,t[1]));tiles.appendChild(e);});host.appendChild(tiles);
    var g=h("div","pgrid");host.appendChild(g);
    var c1=h("div");g.appendChild(c1);
    c1.appendChild(h("h4",null,"Ages"));
    var ag=h("div","ages hbars");c1.appendChild(ag);
    var mx=Math.max.apply(null,d.ages);
    var rows=d.ages.map(function(v,i){var row=h("div","hb");row.appendChild(h("div","lab",AGE[i]));var tr=h("div","htrack"),f=h("div","hfill",v+"%");f.style.width=Math.max(14,v/mx*100)+"%";tr.appendChild(f);row.appendChild(tr);ag.appendChild(row);return row;});
    var aro=readout();aro.style.fontSize=".92rem";c1.appendChild(aro);
    pickRows(ag,rows,function(i){var under20=d.ages[0]+d.ages[1],over60=d.ages[6]+d.ages[7]+d.ages[8];aro.innerHTML="<b>Ages "+AGE[i]+":</b> "+d.ages[i]+"% of "+d.name+" residents. Overall, "+under20+"% are under 20 and "+over60+"% are 60 or older.";},6);
    var c2=h("div");g.appendChild(c2);
    seg(c2,"Race and ethnicity",d.race,pct);
    seg(c2,"Education (adults 25 and older)",d.edu.map(function(v,i){return [EDU[i][0],v,EDU[i][1]];}),pct);
    seg(c2,"Household income",d.inc.map(function(v,i){return [INC[i][0],v,INC[i][1]];}),pct);
    var c3=h("div");g.appendChild(c3);
    seg(c3,d.reg.title,d.reg.parts,cnt);
    if(d.reg.extra){seg(c3,d.reg.extra.title,d.reg.extra.parts,cnt);c3.appendChild(h("p","psrc",d.reg.extra.note));}
    var c4=h("div");g.appendChild(c4);
    c4.appendChild(h("h4",null,"Districts and local government"));
    var tb=h("div","tablebox"),tbl=h("table","data"),thd=h("thead"),trh=h("tr");
    ["Office","District","2026 result or current holder"].forEach(function(x){var th=h("th",null,x);th.scope="col";trh.appendChild(th);});thd.appendChild(trh);tbl.appendChild(thd);
    var tbd=h("tbody");d.dist.forEach(function(r){var tr=h("tr"),th=h("th",null,r[0]);th.scope="row";tr.appendChild(th);tr.appendChild(h("td",null,r[1]));tr.appendChild(h("td",null,r[2]||"—"));tbd.appendChild(tr);});tbl.appendChild(tbd);tb.appendChild(tbl);c4.appendChild(tb);
    host.appendChild(h("h4",null,"More facts"));
    var dl=h("dl","pfacts");d.facts.forEach(function(f){var w=h("div");w.appendChild(h("dt",null,f[0]));w.appendChild(h("dd",null,f[1]));dl.appendChild(w);});host.appendChild(dl);
    var src=h("p","psrc");src.innerHTML="Sources: people, ages, race, education, income and housing from the Census Bureau's American Community Survey, 2024 1-year estimates, via <a href=\""+d.cr+"\">Census Reporter</a> (margins of error apply; race groups other than Hispanic are non-Hispanic). Voters and districts: "+d.vsrc+".";
    host.appendChild(src);
  });
})();

/* ---------- Presentation viewer ---------- */
(function(){
  var SL=[
   ["Three Flipper Counties","Cover. Main takeaway: all three counties moved back from 2024, but only Robeson moved sharply from 2022. What changed there: more Democratic votes and fewer Republican ones."],
   ["What changed since 2022","Robeson moved 18.1 points toward Democrats, Cambria 3.6 toward Democrats and Macomb 1.6 toward Republicans. The Republican edge in Robeson's U.S. Senate vote was 127 votes."],
   ["Why did this happen?","Four explanations: votes cast, midterm habit, local names and reported local issues. County totals cannot prove why."],
   ["How the research was done","Official election results, voter registration files, Census survey data, local news reports, and corrections and limits."],
   ["The three counties","Photos with population and registered voters: Robeson 118,624 people and 78,440 voters; Cambria 130,108 and 86,151; Macomb 886,175 and 734,542."],
   ["Eighteen years of margins","Line chart of winning margins from 2008 to 2026. The same numbers are in Figure 1 on this page."],
   ["Presidential vote share","Line charts of Republican and Democratic share, 2008 to 2024. The same numbers are in Figure 2 on this page."],
   ["Only Robeson broke the pattern","Arrows from 2022 to 2026. Robeson R +18.5 to R +0.4; Cambria R +17.0 to R +13.4; Macomb D +5.2 to D +3.6."],
   ["Votes cast and turnout","Votes by party in 2022 and 2026, and 2026 turnout. The same numbers are in Figures 5 and 6 on this page."],
   ["Registration was a weak guide","Robeson registration from 2012 to 2026, and registration compared with the vote. See Figures 8 and 9 on this page."],
   ["Voters split their tickets","Sheriff Wilkins 74.6% and Cooper 48.6% in Robeson; Burns 58.4% in District 72 and Shapiro 42.4% in Cambria; Hackel 61.4% and Benson 51.0% in Macomb."],
   ["Robeson: the largest swing","Courthouse photo and 2026 results by race. The same numbers are in Figure 10 on this page."],
   ["Cambria: still Republican","Courthouse photo, 2026 results by race, and Burns compared with the top Democrat. See Figures 11 and 12 on this page."],
   ["Macomb: a split ticket again","Mount Clemens photo and 2026 results by race. The same numbers are in Figure 14 on this page."],
   ["Three different counties","Race and ethnicity, age, education, income and poverty. The same figures, apart from poverty, are charted in the county profiles; poverty is under More facts."],
   ["How firm are the results?","Official: Robeson and Macomb. Settled: the Senate District 24 recount. Open when last reported: Robeson Commission District 6. Still to confirm: Cambria's certified totals."],
   ["What this means","Use the last midterm as the baseline, look past registration, do not read 2026 as a forecast, use precinct data next, and recheck open items."],
   ["Sources","Election offices, registration files, Census survey data, Wikipedia tables and local reporting."]
  ];
  var img=document.getElementById("deckimg"),ti=document.getElementById("decktitle"),deck=document.getElementById("deck"),cur=0;
  if(!img)return;
  function src(i){return "slides/"+(i<9?"0":"")+(i+1)+".jpg";}
  var sc=scrubber(document.getElementById("deckctl"),{n:18,labels:SL.map(function(_,i){return (i+1)+"/18";}),value:0,unit:"slide",aria:"Choose a slide",onChange:function(i){
    cur=i;img.src=src(i);img.alt="Slide "+(i+1)+": "+SL[i][0]+". "+SL[i][1];ti.textContent="Slide "+(i+1)+" of 18: "+SL[i][0];
    if(i>0&&i<17)(new Image()).src=src(i+1);
  }});
  deck.addEventListener("keydown",function(e){if(e.target!==deck)return;if(e.key==="ArrowRight"){e.preventDefault();sc.set(cur+1);}if(e.key==="ArrowLeft"){e.preventDefault();sc.set(cur-1);}});
  var x0=null;img.addEventListener("touchstart",function(e){x0=e.touches[0].clientX;},{passive:true});
  img.addEventListener("touchend",function(e){if(x0===null)return;var d=e.changedTouches[0].clientX-x0;x0=null;if(Math.abs(d)>40)sc.set(cur+(d<0?1:-1));});
})();
})();
