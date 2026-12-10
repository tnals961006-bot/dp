import {generate} from './generator'
self.onmessage=e=>self.postMessage(generate(e.data))
