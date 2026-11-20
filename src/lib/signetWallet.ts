import Wallet, { AddressPurpose, BitcoinNetworkType, DefaultAdaptersInfo, getDefaultProvider } from 'sats-connect'

type UniSatChain = { enum?: string; name?: string; network?: string }
type UniSatProvider = { getChain?: () => Promise<UniSatChain> }
declare global { interface Window { unisat?: UniSatProvider } }

export type SignetWalletAccount = { address: string; publicKey?: string }

export async function connectSignetWallet(): Promise<SignetWalletAccount> {
  // `wallet_connect` and `wallet_getNetwork` are Xverse methods. Sats Connect's
  // UniSat adapter supports the legacy `getAccounts` method instead.
  const response = await Wallet.request('getAccounts', {
    purposes: [AddressPurpose.Payment],
    message: 'Connect to TontineKit for a Signet test payout.',
  })
  if (response.status === 'error') throw new Error(response.error.message)
  const account = response.result.find((item) => item.purpose === AddressPurpose.Payment && item.address)
  if (!account) throw new Error('The wallet did not share a Bitcoin payment address.')
  await assertSignetNetwork()
  return { address: account.address, publicKey: account.publicKey }
}

export async function disconnectSignetWallet() {
  await Wallet.disconnect()
}

export async function sendSignetTransfer(address: string, amountSats: number): Promise<string> {
  await assertSignetNetwork()
  const response = await Wallet.request('sendTransfer', { recipients: [{ address, amount: amountSats }] })
  if (response.status === 'error') throw new Error(response.error.message)
  return response.result.txid.toLowerCase()
}

async function assertSignetNetwork() {
  const selectedProvider = getDefaultProvider()
  if (selectedProvider === DefaultAdaptersInfo.unisat.id) {
    const chain = await window.unisat?.getChain?.()
    if (!chain) throw new Error('Update UniSat Wallet to a version that supports chain detection, then reconnect. No transaction was sent.')
    if (chain.enum !== 'BITCOIN_SIGNET') {
      throw new Error(`UniSat is on ${chain.name || 'another Bitcoin network'}. Switch it to Bitcoin Signet before continuing. No transaction was sent.`)
    }
    return
  }
  const network = await Wallet.request('wallet_getNetwork', null)
  if (network.status === 'error') throw new Error(network.error.message)
  if (network.result.bitcoin.name !== BitcoinNetworkType.Signet) {
    throw new Error('Switch your wallet to Bitcoin Signet before sending. No transaction was submitted.')
  }
}
