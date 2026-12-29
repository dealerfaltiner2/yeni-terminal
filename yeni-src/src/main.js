import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { kurAl } from './api.js';
kurAl();
mount(App, { target: document.getElementById('app') });
