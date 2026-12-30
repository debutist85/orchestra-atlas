import { createServer } from 'node:http'
import { makeFixture } from './fixture.mjs'

const [variant, port = '4177', appOrigin = 'http://127.0.0.1:4176'] = process.argv.slice(2)
const fixture = await makeFixture(variant, 'http://127.0.0.1:' + port, appOrigin)
createServer((request, response) => {
  response.on('finish', () => console.log(request.method, new URL(request.url, appOrigin).pathname, response.statusCode))
  fixture(request, response, error => response.writeHead(error ? 500 : 404).end())
}).listen(Number(port), '127.0.0.1')
