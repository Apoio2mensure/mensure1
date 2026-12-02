/* Login de funcionários: e-mail + senha (Firebase Authentication). */
import { configurado, auth, DOMINIO, PAGINA_AREA, signInWithEmailAndPassword, sendPasswordResetEmail, signOut, onAuthStateChanged, MSG_FALHA, mensagemErro, acessoLiberado, vencimentoDoLogin } from './funcionarios-firebase.js';

const $ = (id) => document.getElementById(id);
const form = $('fx-form'), inEmail = $('fx-email'), inSenha = $('fx-senha');
const btn = $('fx-entrar'), btnEsqueci = $('fx-esqueci'), btnVer = $('fx-ver'), status = $('fx-status');
let entrando = false;

function msg(texto, tipo) {
  status.textContent = texto || '';
  status.className = 'fx-status' + (tipo ? ' fx-' + tipo : '');
}
function ocupado(on) {
  btn.disabled = on; btnEsqueci.disabled = on;
  btn.textContent = on ? 'Entrando…' : 'Entrar';
}
const espera = () => new Promise((r) => setTimeout(r, 500 + Math.random() * 500));
function emailValido() {
  const v = inEmail.value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { msg('Digite o seu e-mail.', 'erro'); inEmail.focus(); return null; }
  return v;
}

btnVer.addEventListener('click', () => {
  const mostrar = inSenha.type === 'password';
  inSenha.type = mostrar ? 'text' : 'password';
  btnVer.textContent = mostrar ? 'Ocultar' : 'Mostrar';
  btnVer.setAttribute('aria-pressed', mostrar ? 'true' : 'false');
});

if (!configurado) {
  msg('Login ainda não configurado: faltam as chaves do Firebase em js/funcionarios-firebase.js.', 'erro');
  btn.disabled = true; btnEsqueci.disabled = true;
} else {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = emailValido();
    if (!email) return;
    if (!inSenha.value) { msg('Digite a sua senha.', 'erro'); inSenha.focus(); return; }
    entrando = true; ocupado(true); msg('');
    if (!email.endsWith(DOMINIO)) { // não consulta o Firebase e responde igual a qualquer outra falha
      await espera(); inSenha.value = ''; entrando = false; ocupado(false); msg(MSG_FALHA, 'erro'); return;
    }
    try {
      const cred = await signInWithEmailAndPassword(auth, email, inSenha.value);
      const eu = await acessoLiberado(cred.user);
      if (!eu) {
        await signOut(auth);
        inSenha.value = '';
        msg(MSG_FALHA, 'erro');
        entrando = false; ocupado(false); return;
      }
      msg('Acesso liberado. Redirecionando…', 'ok');
      location.replace(PAGINA_AREA);
    } catch (err) {
      entrando = false; ocupado(false);
      inSenha.value = '';
      msg(mensagemErro(err), 'erro');
    }
  });

  btnEsqueci.addEventListener('click', async () => {
    const email = emailValido();
    if (!email) return;
    ocupado(true); msg('');
    try { if (email.endsWith(DOMINIO)) await sendPasswordResetEmail(auth, email); else await espera(); } catch (err) { /* resposta única, não revela quem está cadastrado */ }
    ocupado(false);
    msg('Se o e-mail estiver cadastrado, enviamos um link para criar uma nova senha. Veja também a caixa de spam.', 'ok');
  });

  /* Quem já tem login válido (menos de 24 h e liberado) vai direto para a área restrita */
  onAuthStateChanged(auth, async (user) => {
    if (!user || entrando) return;
    try {
      if (Date.now() < await vencimentoDoLogin(user) && await acessoLiberado(user)) location.replace(PAGINA_AREA);
      else await signOut(auth);
    } catch (err) { /* sem conexão: segue na tela de login */ }
  });
}
