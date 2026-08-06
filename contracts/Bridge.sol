// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {TendermintLC} from "./TendermintLC.sol";
import {IBCToken} from "./IBCToken.sol";

contract Bridge {
    TendermintLC public immutable lc;
    IBCToken public immutable token;

    mapping(uint64 => bool) public delivered;
    uint64 public deliveredCount;
    uint64 public outgoingSeq;

    event TransferReceived(
        uint64 indexed sequence,
        address indexed recipient,
        uint256 amount,
        string denom,
        uint64 proofHeight
    );
    event BurnPacket(
        uint64 indexed sequence,
        address indexed sender,
        string cosmosRecipient,
        uint256 amount,
        uint64 timeoutHeight
    );

    /// Wires the bridge to its light client and token contracts.
    constructor(address lcAddress, address tokenAddress) {
        lc = TendermintLC(lcAddress);
        token = IBCToken(tokenAddress);
    }

    /// Mints ibcATOM to the recipient once the proof height is verified by the light client and the packet is unseen.
    function receiveTransfer(
        uint64 sequence,
        string calldata,
        address recipient,
        uint256 amount,
        string calldata denom,
        uint64 proofHeight
    ) external {
        require(!lc.isFrozen(), "client frozen");
        require(!delivered[sequence], "already delivered");
        require(lc.hasVerifiedHeight(proofHeight), "height not verified");
        delivered[sequence] = true;
        deliveredCount++;
        token.mint(recipient, amount);
        emit TransferReceived(sequence, recipient, amount, denom, proofHeight);
    }

    /// Burns the caller's ibcATOM and emits a packet instructing Cosmos to release the underlying ATOM.
    function burnAndSend(uint256 amount, string calldata cosmosRecipient, uint64 timeoutHeight)
        external
    {
        require(amount > 0, "zero amount");
        token.burn(msg.sender, amount);
        outgoingSeq++;
        emit BurnPacket(outgoingSeq, msg.sender, cosmosRecipient, amount, timeoutHeight);
    }

    /// Returns the ibcATOM balance of an account.
    function tokenBalance(address account) external view returns (uint256) {
        return token.balanceOf(account);
    }

    /// Returns whether an inbound packet sequence has already been delivered.
    function isDelivered(uint64 sequence) external view returns (bool) {
        return delivered[sequence];
    }
}