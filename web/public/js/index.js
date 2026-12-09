  // Uygulamayi Indir: magaza dugmelerine kaydir ve onlari bir an buyut
  (function(){
    var btn=document.querySelector(".btn-head"), box=document.getElementById("indir"), t;
    btn.addEventListener("click",function(e){
      e.preventDefault();
      box.scrollIntoView({behavior:"smooth",block:"center"});
      box.classList.remove("pop"); clearTimeout(t);
      setTimeout(function(){ box.classList.add("pop"); t=setTimeout(function(){ box.classList.remove("pop"); },1800); },450);
    });
  })();
