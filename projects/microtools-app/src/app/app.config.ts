import {
  ApplicationConfig,
  isDevMode,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { provideMicrotools, provideWorkbench } from '@microtools/core';
import {
  dataFormatStudio,
  dataFormatStudioUi,
  diffStudio,
  diffStudioUi,
  textTransformerStudio,
  textTransformerStudioUi,
} from '@microtools/tools';
import { provideToolUi } from '@microtools/ui';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
    provideMicrotools(dataFormatStudio, textTransformerStudio, diffStudio),
    provideWorkbench({ defaultToolId: dataFormatStudio.id }),
    provideToolUi(dataFormatStudioUi, diffStudioUi, textTransformerStudioUi),
  ],
};
