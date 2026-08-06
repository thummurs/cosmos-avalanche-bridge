// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract TendermintLC {
    struct Validator {
        address addr;
        uint256 votingPower;
    }

    struct Header {
        string chainId;
        uint64 height;
        uint64 timestamp;
        bytes32 appHash;
    }

    struct CommitSig {
        address validatorAddr;
        bytes signature;
    }

    struct ClientState {
        string chainId;
        uint64 latestHeight;
        uint256 trustingPeriod;
        bool frozen;
    }

    struct ConsensusState {
        bytes32 appHash;
        uint64 timestamp;
    }

    ClientState public clientState;
    mapping(uint64 => ConsensusState) public consensusStates;
    Validator[] public validators;
    uint256 public totalVotingPower;

    event ClientUpdated(uint64 indexed height, bytes32 appHash);
    event ClientFrozen(string reason);

    /// Initializes the client with a chain id, trusting period, genesis consensus state, and validator set.
    constructor(
        string memory chainId,
        uint256 trustingPeriod,
        uint64 initHeight,
        bytes32 initAppHash,
        uint64 initTimestamp,
        Validator[] memory initValidators
    ) {
        clientState = ClientState({
            chainId: chainId,
            latestHeight: initHeight,
            trustingPeriod: trustingPeriod,
            frozen: false
        });
        consensusStates[initHeight] = ConsensusState({appHash: initAppHash, timestamp: initTimestamp});
        for (uint256 i = 0; i < initValidators.length; i++) {
            validators.push(initValidators[i]);
            totalVotingPower += initValidators[i].votingPower;
        }
    }

    /// Verifies a new Cosmos header against the validator set and advances the client.
    function updateClient(Header calldata h, CommitSig[] calldata sigs) external {
        require(!clientState.frozen, "client frozen");
        require(h.height > clientState.latestHeight, "stale height");
        require(
            keccak256(bytes(h.chainId)) == keccak256(bytes(clientState.chainId)),
            "chainId mismatch"
        );
        require(h.timestamp <= block.timestamp + 60, "header from future");
        ConsensusState memory last = consensusStates[clientState.latestHeight];
        require(
            block.timestamp <= uint256(last.timestamp) + clientState.trustingPeriod,
            "trusting period expired"
        );
        uint256 signedPower = _verifyCommit(h, sigs);
        require(signedPower * 3 > totalVotingPower * 2, "insufficient voting power");
        consensusStates[h.height] = ConsensusState({appHash: h.appHash, timestamp: h.timestamp});
        clientState.latestHeight = h.height;
        emit ClientUpdated(h.height, h.appHash);
    }

    /// Returns true if a consensus state has been stored for the given height.
    function hasVerifiedHeight(uint64 height) external view returns (bool) {
        return consensusStates[height].timestamp != 0;
    }

    /// Returns the verified app hash committed at the given height.
    function getAppHash(uint64 height) external view returns (bytes32) {
        return consensusStates[height].appHash;
    }

    /// Returns whether the client has been frozen due to misbehaviour.
    function isFrozen() external view returns (bool) {
        return clientState.frozen;
    }

    /// Freezes the client if two conflicting headers at the same height are both validly committed.
    function submitMisbehaviour(
        Header calldata h1,
        CommitSig[] calldata sigs1,
        Header calldata h2,
        CommitSig[] calldata sigs2
    ) external {
        require(!clientState.frozen, "client frozen");
        require(h1.height == h2.height, "different heights");
        require(h1.appHash != h2.appHash, "identical headers");
        require(
            keccak256(bytes(h1.chainId)) == keccak256(bytes(clientState.chainId)),
            "h1 chainId mismatch"
        );
        require(
            keccak256(bytes(h2.chainId)) == keccak256(bytes(clientState.chainId)),
            "h2 chainId mismatch"
        );
        require(_verifyCommit(h1, sigs1) * 3 > totalVotingPower * 2, "h1 not committed");
        require(_verifyCommit(h2, sigs2) * 3 > totalVotingPower * 2, "h2 not committed");
        clientState.frozen = true;
        emit ClientFrozen("equivocation");
    }

    /// Computes the digest that validators sign over for a header.
    function _signBytes(Header memory h) internal pure returns (bytes32) {
        return keccak256(abi.encode(h.chainId, h.height, h.timestamp, h.appHash));
    }

    /// Accumulates the voting power of distinct known validators whose signatures cover the header.
    function _verifyCommit(Header memory h, CommitSig[] memory sigs)
        internal
        view
        returns (uint256 signedPower)
    {
        bytes32 digest = _signBytes(h);
        for (uint256 i = 0; i < validators.length; i++) {
            address vaddr = validators[i].addr;
            for (uint256 j = 0; j < sigs.length; j++) {
                if (_recover(digest, sigs[j].signature) == vaddr) {
                    signedPower += validators[i].votingPower;
                    break;
                }
            }
        }
    }

    /// Recovers the signer address from a 65-byte (r,s,v) signature over a digest.
    function _recover(bytes32 digest, bytes memory sig) internal pure returns (address) {
        require(sig.length == 65, "bad sig length");
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := mload(add(sig, 0x20))
            s := mload(add(sig, 0x40))
            v := byte(0, mload(add(sig, 0x60)))
        }
        if (v < 27) {
            v += 27;
        }
        return ecrecover(digest, v, r, s);
    }
}