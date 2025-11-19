import { type FC, useEffect, useState } from "react";
import { CashOutVoucherButton } from "./CashOutVoucherButton";
import { Address as AddressType, encodePacked, formatEther, keccak256, parseEther, toBytes, verifyMessage } from "viem";
import { Address } from "~~/components/scaffold-eth";
import { useDeployedContractInfo, useWatchBalance } from "~~/hooks/scaffold-eth";
import { recoverMessageAddress } from "viem";


export const STREAM_ETH_VALUE = "0.5";
export const ETH_PER_CHARACTER = "0.01";

export type Voucher = { updatedBalance: bigint; signature: `0x${string}}` };

type GuruProps = {
  challenged: Array<AddressType>;
  closed: Array<AddressType>;
  opened: Array<AddressType>;
  writable: Array<AddressType>;
};

export const Guru: FC<GuruProps> = ({ challenged, closed, opened, writable }) => {
  const { data: deployedContractData } = useDeployedContractInfo("Streamer");
  const { data: balance } = useWatchBalance({ address: deployedContractData?.address });

  const [wisdoms, setWisdoms] = useState<{ [key: AddressType]: string }>({});
  const [vouchers, setVouchers] = useState<{ [key: AddressType]: Voucher }>({});

  // channels
  const [channels, setChannels] = useState<{ [key: AddressType]: BroadcastChannel }>({});

  useEffect(() => {
    const newChannels: { [key: string]: BroadcastChannel } = {};

    opened.forEach(openedChannel => {
      if (!channels[openedChannel]) {
        newChannels[openedChannel] = new BroadcastChannel(openedChannel);
      }
    });

    if (Object.keys(newChannels).length > 0) {
      setChannels({
        ...channels,
        ...newChannels,
      });
    }
  }, [channels, opened]);

  (Object.keys(channels) as AddressType[])?.forEach(clientAddress => {
    channels[clientAddress].onmessage = receiveVoucher(clientAddress);
  });

  const provideService = (client: AddressType, wisdom: string) => {
    setWisdoms({ ...wisdoms, [client]: wisdom });
    channels[client]?.postMessage(wisdom);
  };

  /**
   * wraps a voucher processing function for each client.
   */
  function receiveVoucher(clientAddress: AddressType) {
    /**
     * Handle incoming payments from the given client.
     */
    async function processVoucher({ data }: { data: Pick<Voucher, "signature"> & { updatedBalance: string } }) {
  if (!data.updatedBalance || !data.signature) {
    return;
  }

  // 1) Parse updatedBalance
  const updatedBalanceHex = `0x${data.updatedBalance}` as `0x${string}`;
  const updatedBalance = BigInt(updatedBalanceHex);

  // 2) Recreate the original message (exact same as Rube)
  const packed = encodePacked(["uint256"], [updatedBalance]);
  const hashed = keccak256(packed);

  // 3) Verify signature (recovers signer)
  // 3) Verify signature (recover signer)
  const recovered = await recoverMessageAddress({
  message: { raw: toBytes(hashed) },
  signature: data.signature,
  });


  if (recovered.toLowerCase() !== clientAddress.toLowerCase()) {
    console.error("❌ Invalid voucher signature for client:", clientAddress);
    return;
  }



  // 4) Check if this voucher is better (higher updatedBalance)
  const existingVoucher = vouchers[clientAddress];

  if (existingVoucher === undefined || updatedBalance < existingVoucher.updatedBalance) {
    setVouchers(prev => ({
      ...prev,
      [clientAddress]: {
        updatedBalance,
        signature: data.signature,
      },
    }));
  }
}


    return processVoucher;
  }

  return (
    <>
      <p className="block text-2xl mt-0 mb-2 font-semibold">Hello Guru!</p>
      <p className="block text-xl mt-0 mb-1 font-semibold">
        You have {writable.length} channel{writable.length == 1 ? "" : "s"} open
      </p>
      <p className="mt-0 text-lg text-center font-semibold">
        Total ETH locked: {Number(formatEther(balance?.value || 0n)).toFixed(4)} ETH
      </p>
      <div className="mt-4 text-lg">
        Channels with <button className="btn btn-sm btn-error">RED</button> withdrawal buttons are under challenge
        on-chain, and should be redeemed ASAP.
      </div>
      <div className="mt-4 w-full flex flex-col">
        {writable.map(clientAddress => (
          <div key={clientAddress} className="w-full flex flex-col border-primary border-t py-6">
            <Address address={clientAddress} size="xl" />
            <textarea
              className="mt-3 bg-base-200"
              rows={3}
              placeholder="Provide your wisdom here..."
              onChange={e => {
                e.stopPropagation();
                const updatedWisdom = e.target.value;
                provideService(clientAddress, updatedWisdom);
              }}
              value={wisdoms[clientAddress]}
            />

            <div className="mt-2 flex justify-between">
              <div>
                Served: <strong>{wisdoms[clientAddress]?.length || 0}</strong>&nbsp;chars
              </div>
              <div>
                Received:{" "}
                <strong id={`claimable-${clientAddress}`}>
                  {vouchers[clientAddress]
                    ? formatEther(parseEther(STREAM_ETH_VALUE) - vouchers[clientAddress].updatedBalance)
                    : 0}
                </strong>
                &nbsp;ETH
              </div>
            </div>

            {/* Checkpoint 4: */}
            {<CashOutVoucherButton
              key={clientAddress}
              clientAddress={clientAddress}
              challenged={challenged}
              closed={closed}
              voucher={vouchers[clientAddress]}
            />}
          </div>
        ))}
      </div>
    </>
  );
};
