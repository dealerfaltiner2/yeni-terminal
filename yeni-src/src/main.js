import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { kurAl } from './api.js';
import { guncelTemizle, guncelBaslat } from './guncel.js';
kurAl();
guncelTemizle();
mount(App, { target: document.getElementById('app') });
guncelBaslat();
