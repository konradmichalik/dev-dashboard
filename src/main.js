import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/jetbrains-mono';
import './app.css';
import './styles/repos.css';
import './styles/motion.css';
import { mount } from 'svelte';
import App from './App.svelte';

const app = mount(App, { target: document.body });

export default app;
