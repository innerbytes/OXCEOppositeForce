import { createElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createHttpRepository } from './infrastructure/repository.js';
import { createEditor } from './application/editor.js';
import { createEditorStore } from './state/editor.js';
import { App } from './components/App.jsx';

const repository = createHttpRepository();
const editor = createEditor(repository);
const store = createEditorStore(editor);
const root = createRoot(document.getElementById('root'));
root.render(createElement(StrictMode, null, createElement(App, { store })));
store.getState().loadCatalog();

if (import.meta.hot) {
  import.meta.hot.dispose(() => root.unmount());
}
