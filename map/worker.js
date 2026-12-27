import { render } from './render.js'

self.onmessage = ({ data }) => {
  const result = render(data)
  self.postMessage(result, [result.pixels.buffer, result.indices.buffer])
}
