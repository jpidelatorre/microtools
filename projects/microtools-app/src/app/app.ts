import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToolRegistryService } from '@microtools/core';
import { tracerTool } from '@microtools/tools';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  protected readonly title = signal('Microtools');
  protected readonly registry = inject(ToolRegistryService);
  protected readonly tools = this.registry.allTools;

  ngOnInit(): void {
    this.registry.registerTool(tracerTool);
  }
}
