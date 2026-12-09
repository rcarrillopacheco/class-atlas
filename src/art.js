// Draw the landscape on a small pixel grid so its edges stay crisp at any size.
(() => {
  const ctx = document.getElementById('landscape').getContext('2d');
  const w = ctx.canvas.width, h = ctx.canvas.height;
  let seed = 19864;
  const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  function rect(x, y, width, height, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height));
  }
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#211d46'); sky.addColorStop(.53, '#5e4b83'); sky.addColorStop(1, '#bc82a0');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 165; i++) {
    const x = random() * w, y = random() * 76;
    rect(x, y, 1, 1, random() > .55 ? '#d9c8f6' : '#8f80b1');
    if (i % 25 === 0) { rect(x - 1, y, 3, 1, '#e9dff8'); rect(x, y - 1, 1, 3, '#e9dff8'); }
  }
  // Pixel crescent with a stepped rim.
  for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) {
    if (x*x + y*y < 145 && (x-5)*(x-5) + (y+4)*(y+4) > 122)
      rect(458+x, 26+y, 1, 1, x < -6 ? '#d9c9ed' : '#faeac9');
  }
  function ridge(peaks, color) {
    for (let i = 1; i < peaks.length; i++) {
      const [x0,y0] = peaks[i-1], [x1,y1] = peaks[i];
      for (let x = x0; x < x1; x += 2) {
        const y = y0 + (y1-y0)*(x-x0)/(x1-x0);
        rect(x,y,2,h-y,color);
      }
    }
  }
  ridge([[0,81],[68,70],[93,73],[155,54],[190,70],[215,67],[242,73],[275,43],[294,56],[324,31],[352,61],[378,48],[414,68],[446,48],[473,65],[514,37],[560,67]], '#716594');
  ridge([[0,87],[66,82],[113,73],[134,78],[167,59],[183,71],[219,87],[264,75],[293,52],[305,64],[327,45],[337,64],[362,78],[393,64],[408,72],[442,53],[458,68],[481,57],[509,71],[542,50],[560,59]], '#50496f');
  function pine(x,y,size,color) {
    rect(x-1,y-size,2,size,color);
    for(let n=0;n<4;n++){
      const level = y-size+n*size*.18, spread=size*(.1+n*.018);
      for(let k=0;k<size*.36;k+=2) {
        const a=Math.ceil(spread*k/(size*.36));
        rect(x-a,level+k,a*2+1,2,color);
      }
    }
  }
  for(let x=0;x<w;x+=3+random()*5) pine(x,92+8*Math.sin(x/30),10+random()*14,'#494469');
  // A ruined watchtower on the far hillside.
  rect(388,62,12,24,'#38344f'); rect(386,61,16,4,'#38344f');
  for(let x=386;x<402;x+=5)rect(x,58,3,4,'#38344f');
  rect(390,68,2,4,'#e5bd91'); rect(396,76,2,3,'#aa8395');
  ridge([[0,92],[64,80],[109,89],[164,84],[230,97],[285,89],[313,94],[353,81],[383,80],[405,84],[444,98],[472,91],[499,79],[534,84],[560,75]], '#35344f');
  for(let x=134;x<w;x+=6+random()*8) {
    const y=102+6*Math.sin(x/29);pine(x,y,14+random()*19,'#34344f');
  }
  const floor = x => 104+5*Math.sin(x/29)+4*Math.sin(x/15);
  for(let x=0;x<w;x+=2){const y=floor(x);rect(x,y,2,h-y,'#211f36');if(x>280)rect(x,y,2,2,'#474056');}
  function crystal(x,y,length,lean,width,colors){
    for(let k=0;k<length;k++){
      const t=k/length, center=x+t*lean, half=Math.min(1,t*8+.5,(1-t)*4)*width;
      rect(center-half,y-k,Math.ceil(half),1,colors[0]); rect(center,y-k,Math.ceil(half),1,colors[1]);
      if(t>.18 && t<.81)rect(center-half,y-k,1,1,colors[2]);
    }
  }
  for(const [x,size] of [[324,8],[470,14],[519,26],[550,13]]){
    const y=floor(x)+2;
    crystal(x-4,y,size*.65,-size*.32,2.5,['#9868c5','#654c9e','#d3a1ec']);
    crystal(x,y,size,size*.17,3,['#c18dda','#7355ac','#f1bfea']);
    crystal(x+3,y,size*.56,size*.4,2,['#9272ba','#584488','#dbc0ef']);
  }
  const badge = document.getElementById('brand').getContext('2d');
  const pal={d:'#48386c',p:'#a89ad9',h:'#d5cef2',w:'#fff9f2',g:'#edc369'};
  const rows=['                    ','      dddd          ','    ddppppdddd      ','  ddpphhhpppppddd   ','  dpphhhhhppppppd   ','  dpdhhhhhhphhhpd   ','  dpdpphhgpphhhpd   ','  dpdpppgggpphppd   ','  dpdppppgppppppd   ','  dpdpppppppppppd   ','  dpdpppppppppppd   ','  dppdddppppppppd   ','  ddwwwwdddpppppd   ','   ddwwwwwwdddppd   ','     ddwwwwwwwddd   ','       dddwwwwwd    ','          dddwdd    ','             dd     '];
  rows.forEach((row,y)=>[...row].forEach((v,x)=>{if(pal[v]){badge.fillStyle=pal[v];badge.fillRect(x,y,1,1);}}));
})();
