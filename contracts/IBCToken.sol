// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract IBCToken {
    string public constant name = "IBC ATOM";
    string public constant symbol = "ibcATOM";
    uint8 public constant decimals = 6;

    uint256 public totalSupply;
    address public bridge;
    address public owner;

    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    event BridgeSet(address indexed bridge);

    modifier onlyBridge() {
        require(msg.sender == bridge, "not bridge");
        _;
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "not owner");
        _;
    }

    /// Sets the deployer as owner.
    constructor() {
        owner = msg.sender;
    }

    /// Sets the bridge address exactly once.
    function setBridge(address _bridge) external onlyOwner {
        require(bridge == address(0), "bridge already set");
        require(_bridge != address(0), "zero bridge");
        bridge = _bridge;
        emit BridgeSet(_bridge);
    }

    /// Mints new tokens to an account, callable only by the bridge.
    function mint(address to, uint256 amount) external onlyBridge {
        require(to != address(0), "mint to zero");
        totalSupply += amount;
        balanceOf[to] += amount;
        emit Transfer(address(0), to, amount);
    }

    /// Burns tokens from an account, callable only by the bridge.
    function burn(address from, uint256 amount) external onlyBridge {
        uint256 bal = balanceOf[from];
        require(bal >= amount, "burn exceeds balance");
        unchecked {
            balanceOf[from] = bal - amount;
        }
        totalSupply -= amount;
        emit Transfer(from, address(0), amount);
    }

    /// Transfers tokens from the caller to a recipient.
    function transfer(address to, uint256 amount) external returns (bool) {
        return _transfer(msg.sender, to, amount);
    }

    /// Approves a spender to transfer up to a given allowance on the caller's behalf.
    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    /// Transfers tokens on behalf of an owner using an existing allowance.
    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        uint256 allowed = allowance[from][msg.sender];
        if (allowed != type(uint256).max) {
            require(allowed >= amount, "allowance exceeded");
            unchecked {
                allowance[from][msg.sender] = allowed - amount;
            }
        }
        return _transfer(from, to, amount);
    }

    /// Internal balance-moving helper shared by transfer and transferFrom.
    function _transfer(address from, address to, uint256 amount) internal returns (bool) {
        require(to != address(0), "transfer to zero");
        uint256 bal = balanceOf[from];
        require(bal >= amount, "insufficient balance");
        unchecked {
            balanceOf[from] = bal - amount;
            balanceOf[to] += amount;
        }
        emit Transfer(from, to, amount);
        return true;
    }
}