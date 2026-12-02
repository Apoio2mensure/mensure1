/* Área de funcionários (plano gratuito Spark): conexão com o Firebase.
   Login por e-mail e senha (Firebase Authentication). O acesso ao conteúdo é decidido pelas
   REGRAS DO FIRESTORE no servidor (temp/firebase-funcionarios/firestore.rules), não por este script.

   Esta configuração NÃO é segredo (todo site com Firebase a expõe). Para preencher:
     firebase apps:create web "Site Mensure"
     firebase apps:sdkconfig web
   e cole apiKey e appId abaixo. */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, signInWithEmailAndPassword, sendPasswordResetEmail, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { getFirestore, doc, getDoc, collection, query, where, getDocs } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyCqRN5EBB7Zcbeg7P4VN_djQLYu1zBhw-k',
  authDomain: 'site-mensure.firebaseapp.com',
  projectId: 'site-mensure',
  appId: '1:899189189413:web:8ec31c3e2d21d3db9708cc'
};

export const configurado = !/^COLE_AQUI/.test(firebaseConfig.apiKey) && !/^COLE_AQUI/.test(firebaseConfig.appId);
export const DOMINIO = '@mensure.com.br';
export const SESSAO_MS = 24 * 60 * 60 * 1000; // o login vale 24 h (também imposto pelas regras do Firestore)
export const PAGINA_LOGIN = '/login-funcionarios.html';
export const PAGINA_AREA = '/area-funcionarios.html';

const app = configurado ? initializeApp(firebaseConfig) : null;
export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;

export { signInWithEmailAndPassword, sendPasswordResetEmail, signOut, onAuthStateChanged, doc, getDoc, collection, query, where, getDocs };

/* Mensagem única para qualquer falha de credencial: não revela se o e-mail existe, se a senha estava certa ou se o acesso está liberado */
export const MSG_FALHA = 'E-mail ou senha incorretos.';

export function mensagemErro(e) {
  switch (e && e.code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
    case 'auth/user-disabled':
      return MSG_FALHA;
    case 'auth/too-many-requests':
      return 'Muitas tentativas. Aguarde alguns minutos e tente novamente.';
    case 'auth/network-request-failed':
      return 'Não foi possível conectar. Verifique a internet e tente novamente.';
    default:
      return 'Não foi possível concluir. Tente novamente em instantes.';
  }
}

/* Liberado = conta @mensure.com.br. Quem decide de verdade é o Firestore (firestore.rules): mesmo que este teste
   fosse burlado no navegador, as ferramentas só são entregues a e-mail @mensure.com.br com login de menos de 24 h. */
export async function acessoLiberado(user) {
  if (!user || !user.email) return null;
  const email = user.email.toLowerCase();
  if (!email.endsWith(DOMINIO)) return null;
  const nome = email.split('@')[0].replace(/[._-]+/g, ' ').replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase());
  return { nome };
}

/* Momento (ms) em que o login vence: instante do login + 24 h */
export async function vencimentoDoLogin(user) {
  const t = await user.getIdTokenResult();
  return Date.parse(t.authTime) + SESSAO_MS;
}
