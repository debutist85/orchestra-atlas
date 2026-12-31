import { createServer } from 'node:http'
import { makeProtectedCollectionFixture } from './final-fixture.mjs'

const [directory, port = '4177'] = process.argv.slice(2)
if (!directory) throw Error('Supply the private package directory')
const fixture = await makeProtectedCollectionFixture(directory, 'http://127.0.0.1:4176')
createServer(fixture.middleware).listen(Number(port), '127.0.0.1', () => console.log('Protected fixture on loopback'))
