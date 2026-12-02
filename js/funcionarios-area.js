/* Área de funcionários: o HTML não traz nenhum conteúdo restrito.
   A lista de ferramentas é lida do Firestore e só é entregue pelo servidor a quem tem login válido,
   e-mail liberado e login com menos de 24 h (regras em firestore.rules). */
import { configurado, auth, db, PAGINA_LOGIN, signOut, sendPasswordResetEmail, onAuthStateChanged, collection, query, where, getDocs, acessoLiberado, vencimentoDoLogin } from './funcionarios-firebase.js';

const $ = (id) => document.getElementById(id);
const verificando = $('fx-verificando'), painel = $('fx-painel'), lista = $('fx-lista');
let timerExpira = null;

function irParaLogin() { location.replace(PAGINA_LOGIN); }
async function sair() { clearTimeout(timerExpira); try { await signOut(auth); } catch (e) { /* segue para o login */ } irParaLogin(); }
function erroTela(texto) { $('fx-verificando-txt').textContent = texto; verificando.querySelector('.fx-spin').hidden = true; }
function el(tag, classe, texto) {
  const n = document.createElement(tag);
  if (classe) n.className = classe;
  if (texto) n.textContent = texto;
  return n;
}
function urlSegura(u) { return /^https?:\/\//i.test(u) || (u.charAt(0) === '/' && u.charAt(1) !== '/' && u.charAt(1) !== '\\' && !/[\x00-\x1f\x7f]/.test(u)); }

function cartao(f) {
  const a = el('a', 'pg-card fx-ferramenta');
  a.href = f.url;
  if (/^https?:\/\//i.test(f.url)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
  a.appendChild(el('h3', '', f.titulo));
  if (f.descricao) a.appendChild(el('p', '', f.descricao));
  a.appendChild(el('span', 'pg-more', 'Abrir ferramenta →'));
  return a;
}

let todas = [];
const normaliza = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/* Desenha os cartões, já filtrados pela busca (sem acento e sem diferenciar maiúsculas; todas as palavras precisam aparecer) */
function desenhar(filtro) {
  lista.textContent = '';
  const termos = normaliza(filtro).split(/\s+/).filter(Boolean);
  const itens = todas.filter((f) => {
    const texto = normaliza(f.titulo + ' ' + f.descricao + ' ' + f.categoria);
    return termos.every((x) => texto.includes(x));
  });
  if (!itens.length) {
    lista.appendChild(el('p', 'fx-vazio', todas.length ? 'Nenhuma ferramenta encontrada para “' + filtro.trim() + '”.' : 'Nenhuma ferramenta disponível no momento.'));
  } else {
    const grupos = {}, ordem = [];
    itens.forEach((f) => {
      if (!grupos[f.categoria]) { grupos[f.categoria] = []; ordem.push(f.categoria); }
      grupos[f.categoria].push(f);
    });
    ordem.forEach((cat) => {
      const sec = el('section', 'fx-grupo');
      sec.appendChild(el('h2', 'fx-grupo-titulo', cat));
      const grade = el('div', 'pg-grid');
      grupos[cat].forEach((f) => grade.appendChild(cartao(f)));
      sec.appendChild(grade);
      lista.appendChild(sec);
    });
  }
  $('fx-busca-info').textContent = termos.length ? itens.length + (itens.length === 1 ? ' ferramenta encontrada' : ' ferramentas encontradas') : '';
}

function mostrar(user, eu, ferramentas, expira) {
  $('fx-ola').textContent = 'Olá, ' + ((eu.nome || user.email).split(' ')[0]) + '!';
  $('fx-conta').textContent = user.email;
  const ate = new Date(expira);
  $('fx-expira').textContent = 'Login válido até ' + ate.toLocaleDateString('pt-BR') + ' às ' + ate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + '.';
  todas = ferramentas;
  desenhar($('fx-busca').value);
  verificando.hidden = true; painel.hidden = false;
}

async function carregar(user) {
  try {
    const expira = await vencimentoDoLogin(user);
    if (Date.now() >= expira) return sair();
    const eu = await acessoLiberado(user);
    if (!eu) return sair();

    const snap = await getDocs(query(collection(db, 'ferramentas'), where('ativo', '==', true)));
    const ferramentas = snap.docs.map((d) => {
      const x = d.data();
      return {
        titulo: String(x.titulo || '').trim().slice(0, 120),
        descricao: String(x.descricao || '').trim().slice(0, 400),
        url: String(x.url || '').trim().slice(0, 2000),
        categoria: String(x.categoria || '').trim().slice(0, 60) || 'Geral',
        ordem: Number.isFinite(x.ordem) ? x.ordem : 999
      };
    }).filter((f) => f.titulo && urlSegura(f.url))
      .sort((a, b) => a.ordem - b.ordem || a.titulo.localeCompare(b.titulo, 'pt-BR'));

    mostrar(user, eu, ferramentas, expira);
    clearTimeout(timerExpira);
    timerExpira = setTimeout(sair, Math.min(expira - Date.now(), 2147483000)); // encerra sozinho ao completar 24 h
  } catch (e) {
    if (e && e.code === 'permission-denied') return sair();
    erroTela('Não foi possível carregar a área agora. Verifique a internet e recarregue a página.');
  }
}

if (!configurado) {
  erroTela('Área ainda não configurada: faltam as chaves do Firebase em js/funcionarios-firebase.js.');
} else {
  onAuthStateChanged(auth, (user) => { if (!user) irParaLogin(); else carregar(user); });

  $('fx-busca').addEventListener('input', (e) => desenhar(e.target.value));
  $('fx-sair').addEventListener('click', function () { this.disabled = true; sair(); });
  $('fx-senha').addEventListener('click', async function () {
    const user = auth.currentUser;
    if (!user) return;
    this.disabled = true;
    const s = $('fx-aviso-senha');
    try { await sendPasswordResetEmail(auth, user.email); s.textContent = 'Enviamos um link para criar uma nova senha para ' + user.email + '.'; }
    catch (e) { s.textContent = 'Não foi possível enviar agora. Tente novamente em instantes.'; }
    this.disabled = false;
  });
}
