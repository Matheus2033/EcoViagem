import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.tsx';
import './index.css';
import { acordarApi } from './api';

// Começa a acordar o servidor já no carregamento da página.
acordarApi();

// Se o site foi atualizado (deploy novo) com a página aberta no celular, os
// arquivos antigos das telas deixam de existir. Recarrega uma vez para pegar a
// versão nova, em vez de travar na troca de tela.
window.addEventListener('vite:preloadError', (e) => {
  try {
    if (sessionStorage.getItem('ecoviagem_recarregou') === '1') return;
    sessionStorage.setItem('ecoviagem_recarregou', '1');
  } catch { /* ignore */ }
  e.preventDefault();
  window.location.reload();
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
