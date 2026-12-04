import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RepoApp } from './RepoApp';
import './repo.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RepoApp />
  </StrictMode>,
);
