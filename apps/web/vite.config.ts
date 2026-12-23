import {defineConfig, loadEnv} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';

export default defineConfig(({mode})=>{
  const app=fileURLToPath(new URL('.',import.meta.url));
  const root=fileURLToPath(new URL('../../',import.meta.url));
  const key='VITE_API_BASE_URL';
  const api=loadEnv(mode,app,key)[key] || loadEnv(mode,root,key)[key];
  return {
    plugins:[react()],
    base:'/',
    define:api?{'import.meta.env.VITE_API_BASE_URL':JSON.stringify(api)}:{},
  };
});
