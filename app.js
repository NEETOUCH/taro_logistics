'use strict';
const $ = selector => document.querySelector(selector);
const positions = ['Что происходит сейчас', 'Что влияет на ситуацию', 'К чему всё склоняется'];
const statusLine = $('.status');
const dialog = $('dialog');
let deck, spread = [], question = '';
function imagePath(card) {
  if (card.face !== 'typographic') return 'assets/cards/' + card.id + '.svg';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '240');
  svg.setAttribute('height', '323');
  svg.innerHTML = `<rect width="240" height="323" rx="4" fill="#efdbac"/>
    <rect x="7" y="7" width="226" height="309" fill="none" stroke="#283f34"/>
    <rect x="12" y="12" width="216" height="299" fill="none" stroke="#ac8b52"/>
    <path d="M49 115h142M80 235h80" stroke="#ac8b52"/>`;
  function line(value, y, size, italic = false) {
    const text = document.createElementNS(svg.namespaceURI, 'text');
    Object.entries({x:120, y, 'font-family':'Georgia,serif', 'font-size':size,
      'text-anchor':'middle', fill:'#283f34', 'font-style':italic ? 'italic' : 'normal'})
      .forEach(([name, attr]) => text.setAttribute(name, attr));
    text.textContent = value;
    svg.append(text);
  }
  line(card.number, 86, 36);
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.font = '24px Georgia';
  const lines = wrap(ctx, card.title, 195);
  lines.forEach((title, i) => line(title, 179 + (i - (lines.length - 1) / 2) * 29, 24));
  line('Таро Логиста', 275, 16, true);
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
}
function node(tag, text, className) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (className) el.className = className;
  return el;
}
function picture(card) {
  const img = new Image();
  img.src = imagePath(card);
  img.alt = card.number + '. ' + card.title;
  return img;
}
function tile(card) {
  const button = node('button', '', 'tile');
  button.append(picture(card));
  button.onclick = () => {
    $('.detail').replaceChildren(picture(card), node('p', card.prediction));
    dialog.showModal();
  };
  return button;
}
$('.close').onclick = () => dialog.close();
dialog.onclick = event => { if (event.target === dialog) dialog.close(); };
function renderSpread(mixing = false) {
  $('.spread').replaceChildren(...positions.map((label, i) => {
    const article = node('article');
    const heading = node('span', '', 'position');
    heading.append(node('b', ['I','II','III'][i]), label);
    article.append(heading);
    if (spread.length && !mixing) {
      const face = tile(spread[i]);
      face.classList.add('deal');
      face.style.animationDelay = i * .1 + 's';
      article.append(face, node('p', spread[i].prediction));
    } else {
      const back = node('div', '', mixing ? 'back mix' : 'back');
      back.append(node('span','✥','seal'), node('strong','ТАРО ЛОГИСТА'), node('i','«Не вопрошай логиста о будущем, ибо сам он пребывает в неведении».'));
      article.append(back);
    }
    return article;
  }));
}
async function draw(event) {
  event.preventDefault();
  if ($('#draw').disabled) return;
  $('#draw').disabled = true;
  $('#actions').hidden = true;
  question = $('#question').value.trim();
  const pool = [...deck];
  spread = positions.map(() => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  renderSpread(true);
  statusLine.textContent = 'Карты перемешиваются. Перевозчик уточняет у водителя…';
  await new Promise(resolve => setTimeout(resolve, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 550));
  renderSpread();
  statusLine.textContent = question ? 'Ваш вопрос — ' + question : 'Расклад готов. Окончательное подтверждение ожидается от перевозчика.';
  $('#actions').hidden = false;
  $('#draw').textContent = '✧　Новый расклад';
  $('#draw').disabled = false;
}
const reading = () => ['Таро Логиста', question, ...spread.map((c,i) => positions[i] + '\n' + c.number + '. ' + c.title + '\n' + c.prediction)].filter(Boolean).join('\n\n');
async function copy() {
  try { await navigator.clipboard.writeText(reading()); }
  catch {
    const area = node('textarea');
    area.value = reading();
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    if (!ok) { statusLine.textContent = 'Выделенный текст можно скопировать вручную.'; return; }
    area.remove();
  }
  statusLine.textContent = 'Текст расклада скопирован.';
}
function wrap(ctx,text,width) {
  const lines = [''];
  for (const char of text) {
    const i = lines.length - 1;
    lines[i] += char;
    if (ctx.measureText(lines[i]).width <= width) continue;
    const split = lines[i].lastIndexOf(' ');
    const rest = split > 0 ? lines[i].slice(split + 1) : char;
    lines[i] = lines[i].slice(0,split > 0 ? split : -1);
    lines.push(rest);
  }
  return lines;
}
async function pngFile() {
  const cards = [...spread], prompt = question;
  const imgs = cards.map(picture);
  await Promise.all(imgs.map(img => img.decode()));
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  const ctx = canvas.getContext('2d');
  ctx.font = '28px Georgia';
  const questions = prompt ? wrap(ctx,prompt,1090) : [];
  const top = 136 + questions.length * 38;
  ctx.font = '24px Georgia';
  const captions = cards.map(c => wrap(ctx,c.prediction,337));
  canvas.height = top + 553 + Math.max(...captions.map(lines => lines.length)) * 32;
  ctx.fillStyle = '#f4efdf'; ctx.fillRect(0,0,1200,canvas.height);
  ctx.fillStyle = '#193c32'; ctx.textAlign = 'center'; ctx.font = '54px Georgia'; ctx.fillText('Таро Логиста',600,72);
  ctx.font = '28px Georgia'; questions.forEach((line,j) => ctx.fillText(line,600,120+j*38));
  cards.forEach((c,i) => {
    const x = 210+i*390;
    ctx.font = 'italic 25px Georgia'; ctx.fillText(positions[i],x,top,365);
    ctx.drawImage(imgs[i],x-174,top+20,348,468);
    ctx.font = '24px Georgia'; captions[i].forEach((line,j) => ctx.fillText(line,x,top+526+j*32));
  });
  const blob = await new Promise(resolve => canvas.toBlob(resolve,'image/png'));
  if (!blob) throw Error('PNG');
  return new File([blob],'taro-logista.png',{type:'image/png'});
}
function download(file) {
  const url = URL.createObjectURL(file), link = node('a');
  link.href = url; link.download = file.name; link.click();
  setTimeout(() => URL.revokeObjectURL(url),30000);
}
async function exportReading(share) {
  const text = reading();
  try {
    const file = await pngFile();
    if (share && navigator.canShare?.({files:[file]})) {
      try { await navigator.share({files:[file],title:'Таро Логиста',text}); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    } else if (share && navigator.share) {
      try { await navigator.share({title:'Таро Логиста',text}); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    download(file);
    statusLine.textContent = 'Изображение расклада готово к скачиванию.';
  } catch { statusLine.textContent = 'Не удалось создать изображение. Можно скопировать текст расклада.'; }
}
async function init() {
  const response = await fetch('data/cards.json');
  if (!response.ok) throw Error('deck');
  deck = await response.json();
  if ($('.grid')) { $('.grid').replaceChildren(...deck.map(tile)); return; }
  renderSpread();
  $('form').onsubmit = draw;
  $('#draw').disabled = false;
  $('#copy').onclick = copy;
  $('#png').onclick = () => exportReading(false);
  $('#share').onclick = () => exportReading(true);
}
init().catch(() => { statusLine.textContent = 'Не удалось загрузить колоду. Обновите страницу.'; });
