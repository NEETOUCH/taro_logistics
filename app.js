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
  $('#manual-link').hidden = true;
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
  $('.winter').classList.add('dealing');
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
  $('.winter').classList.remove('dealing');
  $('#draw').disabled = false;
}
async function shareReading() {
  const params = new URLSearchParams({cards: spread.map(card => card.id).join(',')});
  if (question) params.set('q', question);
  const url = new URL(location.pathname, location.origin);
  url.hash = params.toString();
  if (navigator.share) {
    try {
      await navigator.share({title: 'Таро Логиста', url: url.href});
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url.href);
    statusLine.textContent = 'Ссылка на расклад скопирована.';
  } catch {
    const field = $('#manual-link');
    field.value = url.href;
    field.hidden = false;
    field.focus();
    field.select();
    statusLine.textContent = 'Скопируйте выделенную ссылку.';
  }
}
async function init() {
  const response = await fetch('data/cards.json');
  if (!response.ok) throw Error('deck');
  deck = await response.json();
  if ($('.grid')) { $('.grid').replaceChildren(...deck.map(tile)); return; }
  const params = new URLSearchParams(location.hash.slice(1));
  const ids = params.get('cards')?.split(',') || [];
  if (ids.length === 3 && new Set(ids).size === 3 && ids.every(id => deck.some(c => c.id === id))) {
    question = (params.get('q') || '').slice(0, 240);
    $('#question').value = question;
    spread = ids.map(id => deck.find(c => c.id === id));
    showResult();
  } else {
    renderSpread();
  }
  $('#again').onclick = draw;
  $('form').onsubmit = draw;
  $('#draw').disabled = false;
  $('#share').onclick = shareReading;
}
init().catch(() => { statusLine.textContent = 'Не удалось загрузить колоду. Обновите страницу.'; });
