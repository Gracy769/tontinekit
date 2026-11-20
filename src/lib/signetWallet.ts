import Wallet, { AddressPurpose, BitcoinNetworkType } from 'sats-connect'

export type SignetWalletAccount = { address: string; publicKey?: string }

export async function connectSignetWallet(): Promise<SignetWalletAccount> {
  const response = await Wallet.request('wallet_connect', {
    addresses: [AddressPurpose.Payment],
    network: BitcoinNetworkType.Signet,
    message: 'Connect to TontineKit for a Signet test payout.',
  })
  if (response.status === 'error') throw new Error(response.error.message)
  if (response.result.network.bitcoin.name !== BitcoinNetworkType.Signet) {
    throw new Error('The wallet did not connect on Bitcoin Signet. No transaction was sent.')
  }
  const account = response.result.addresses.find((item) => item.purpose === AddressPurpose.Payment && item.address)
  if (!account) throw new Error('The wallet did not share a Bitcoin payment address.')
  return { address: account.address, publicKey: account.publicKey }
}

export async function disconnectSignetWallet() {
  await Wallet.disconnect()
}

export async function sendSignetTransfer(address: string, amountSats: number): Promise<string> {
  const network = await Wallet.request('wallet_getNetwork', null)
  if (network.status === 'error') throw new Error(network.error.message)
  if (network.result.bitcoin.name !== BitcoinNetworkType.Signet) {
    throw new Error('Switch your wallet to Bitcoin Signet before sending. No transaction was submitted.')
  }
  const response = await Wallet.request('sendTransfer', { recipients: [{ address, amount: amountSats }] })
  if (response.status === 'error') throw new Error(response.error.message)
  return response.result.txid.toLowerCase()
}
