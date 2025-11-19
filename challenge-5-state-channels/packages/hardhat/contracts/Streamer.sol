// SPDX-License-Identifier: MIT
pragma solidity >=0.8.0 <0.9.0;

import "@openzeppelin/contracts/access/Ownable.sol";
import "hardhat/console.sol";

contract Streamer is Ownable {
    event Opened(address, uint256);
    event Challenged(address);
    event Withdrawn(address, uint256);
    event Closed(address);

    mapping(address => uint256) balances;
    mapping(address => uint256) canCloseAt;

    constructor() Ownable(msg.sender) {}

    function fundChannel() public payable {
    // 1. Sender must not already have a channel
    require(balances[msg.sender] == 0, "Channel already exists");

    // 2. Must send ETH
    require(msg.value > 0, "Must send ETH");

    // 3. Record balance
    balances[msg.sender] = msg.value;

    // 4. Emit event
    emit Opened(msg.sender, msg.value);
    }
    function defundChannel() public {
    uint256 closingTime = canCloseAt[msg.sender];

    require(closingTime != 0, "Channel not in closing");
    require(block.timestamp >= closingTime, "Challenge period still active");

    uint256 amount = balances[msg.sender];
    require(amount > 0, "No funds to withdraw");

    balances[msg.sender] = 0;
    canCloseAt[msg.sender] = 0; // clear state

    (bool ok, ) = msg.sender.call{value: amount}("");
    require(ok, "Withdraw failed");

    emit Closed(msg.sender);
}



    function timeLeft(address channel) public view returns (uint256) {
        if (canCloseAt[channel] == 0 || canCloseAt[channel] < block.timestamp) {
            return 0;
        }

        return canCloseAt[channel] - block.timestamp;
    }
    function challengeChannel() public {
    require(balances[msg.sender] > 0, "No open channel");

    // Set closing time (10 seconds challenge window)
    canCloseAt[msg.sender] = block.timestamp + 10;

    emit Challenged(msg.sender);
}

    function withdrawEarnings(Voucher calldata voucher) external {
    // 1. Hash giống Rube
    bytes32 msgHash = keccak256(abi.encodePacked(voucher.updatedBalance));

    // 2. Add Ethereum Signed Message prefix
    bytes32 ethSignedHash =
        keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", msgHash));

    // 3. Recover signer
    address signer = ecrecover(
        ethSignedHash,
        voucher.sig.v,
        voucher.sig.r,
        voucher.sig.s
    );

    require(signer != address(0), "Invalid signature");

    uint256 currentBalance = balances[signer];
    require(currentBalance > voucher.updatedBalance, "No earnings");

    uint256 payout = currentBalance - voucher.updatedBalance;
    balances[signer] = voucher.updatedBalance;

    (bool ok, ) = owner().call{value: payout}("");
    require(ok, "Transfer failed");

    emit Withdrawn(signer, payout);
}





    /*
    Checkpoint 5a: Challenge the channel

    Create a public challengeChannel() function that:
    - checks that msg.sender has an open channel
    - updates canCloseAt[msg.sender] to some future time
    - emits a Challenged event
  */

    /*
    Checkpoint 5b: Close the channel

    Create a public defundChannel() function that:
    - checks that msg.sender has a closing channel
    - checks that the current time is later than the closing time
    - sends the channel's remaining funds to msg.sender, and sets the balance to 0
    - emits the Closed event
  */

    struct Voucher {
        uint256 updatedBalance;
        Signature sig;
    }
    struct Signature {
        bytes32 r;
        bytes32 s;
        uint8 v;
    }
}
