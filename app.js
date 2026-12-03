'use strict';
const $ = selector => document.querySelector(selector);
const positions = ['Что происходит сейчас', 'Что влияет на ситуацию', 'К чему всё склоняется'];
const statusLine = $('.status');
const dialog = $('dialog');
let deck, spread = [], question = '';
const imagePath = card => 'assets/cards/' + card.id + '.svg';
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
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const shortPositions = ['Сейчас', 'Что влияет', 'К чему идёт'];
function renderSpread(mixing = false) {
  $('#result').hidden = false;
  $('.notes').replaceChildren();
  $('.spread').replaceChildren(...positions.map((label, i) => {
    const article = node('article');
    article.append(node('span', shortPositions[i], 'position'));
    if (mixing || !spread.length) {
      const back = node('div', '', mixing ? 'back mix' : 'back');
      back.style.animationDelay = i * -.12 + 's';
      back.append(node('span', '✥', 'seal'));
      article.append(back);
    } else {
      const card = spread[i];
      const face = tile(card);
      face.classList.add('deal');
      face.style.animationDelay = i * .12 + 's';
      article.append(face);
      const note = node('section', '', 'note');
      note.append(node('small', label), node('h3', card.title), node('p', card.prediction));
      $('.notes').append(note);
    }
    return article;
  }));
}
function showResult() {
  renderSpread();
  $('#actions').hidden = false;
  $('#privacy').hidden = !question;
  $('.question-summary').textContent = question;
  $('#draw').textContent = 'Новый расклад →';
  $('#result h2').focus({preventScroll:true});
  $('#result').scrollIntoView({behavior:reducedMotion() ? 'instant' : 'smooth'});
}
async function draw(event) {
  event.preventDefault();
  if ($('#draw').disabled) return;
  $('#draw').disabled = true;
  $('#actions').hidden = true;
  $('#include-question').checked = false;
  question = $('#question').value.trim();
  $('.question-summary').textContent = question;
  const pool = [...deck];
  spread = positions.map(() => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  if (location.hash) {
    try { history.replaceState(null, '', location.pathname + location.search); }
    catch { /* Embedded browsers can restrict History API access. */ }
  }
  renderSpread(true);
  statusLine.textContent = 'Карты перемешиваются. Перевозчик уточняет у водителя…';
  await new Promise(resolve => setTimeout(resolve, reducedMotion() ? 0 : 800));
  showResult();
  statusLine.textContent = 'Расклад готов.';
  $('#draw').disabled = false;
}
const includedQuestion = () => $('#include-question').checked ? question : '';
const reading = () => ['Таро Логиста', includedQuestion(), ...spread.map((c,i) => positions[i] + '\n' + c.number + '. ' + c.title + '\n' + c.prediction)].filter(Boolean).join('\n\n');
function spreadUrl() {
  const url = new URL(location.pathname, location.origin);
  url.hash = 'cards=' + spread.map(card => card.id).join(',');
  return url.href;
}
async function copy(value, message) {
  try { await navigator.clipboard.writeText(value); }
  catch {
    const area = node('textarea');
    area.value = value;
    document.body.append(area);
    area.select();
    if (!document.execCommand('copy')) {
      statusLine.textContent = 'Выделенный текст можно скопировать вручную.';
      return;
    }
    area.remove();
  }
  statusLine.textContent = message;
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
  const cards = [...spread], prompt = includedQuestion();
  const imgs = cards.map(picture);
  await Promise.all(imgs.map(img => img.decode()));
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  const ctx = canvas.getContext('2d');
  ctx.font = '32px Georgia';
  const questions = prompt ? wrap(ctx,prompt,792) : [];
  const captions = cards.map(c => wrap(ctx,c.prediction,792));
  canvas.height = 635 + questions.length * 42 + captions.reduce((sum, lines) => sum + 132 + lines.length * 41, 0);
  ctx.fillStyle = '#142331'; ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle = '#f4efe4'; ctx.font = 'italic 72px Georgia'; ctx.fillText('Таро Логиста',54,105);
  ctx.font = '32px Georgia';
  questions.forEach((line,j) => ctx.fillText(line,54,164+j*42));
  const top = 168 + questions.length * 42;
  imgs.forEach((img,i) => ctx.drawImage(img,54+i*270,top,244,328));
  let y = top + 408;
  cards.forEach((c,i) => {
    ctx.fillStyle = '#aed0df'; ctx.font = '25px sans-serif'; ctx.fillText(positions[i],54,y);
    ctx.fillStyle = '#f4efe4'; ctx.font = 'bold 38px Georgia'; ctx.fillText(c.number + '. ' + c.title,54,y+55,792);
    ctx.font = '32px Georgia';
    captions[i].forEach((line,j) => ctx.fillText(line,54,y+106+j*41));
    y += 132 + captions[i].length * 41;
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
  const ids = new URLSearchParams(location.hash.slice(1)).get('cards')?.split(',') || [];
  if (ids.length === 3 && new Set(ids).size === 3 && ids.every(id => deck.some(c => c.id === id))) {
    spread = ids.map(id => deck.find(c => c.id === id));
    showResult();
  } else {
    renderSpread();
  }
  $('#again').onclick = draw;
  $('form').onsubmit = draw;
  $('#draw').disabled = false;
  $('#copy').onclick = () => copy(reading(), 'Текст скопирован.');
  $('#link').onclick = () => copy(spreadUrl(), 'Ссылка на расклад скопирована.');
  $('#png').onclick = () => exportReading(false);
  $('#share').onclick = () => exportReading(true);
}
init().catch(() => { statusLine.textContent = 'Не удалось загрузить колоду. Обновите страницу.'; });
