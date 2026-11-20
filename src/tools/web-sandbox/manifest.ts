import { PanelsTopLeft } from 'lucide-react';
import { defineTool } from '../defineTool';

export default defineTool({
  id: 'web-sandbox',
  title: 'Web sandbox',
  description: 'Experiment with HTML, CSS, and JavaScript in a live preview.',
  category: 'Web',
  keywords: ['html', 'css', 'javascript', 'js', 'editor', 'playground', 'preview'],
  icon: PanelsTopLeft,
});
