// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract AgenticRootstock is ERC20 {
    constructor(address initialHolder, uint256 initialSupply)
        ERC20("AgenticRootstock", "ARSK")
    {
        _mint(initialHolder, initialSupply);
    }
}
