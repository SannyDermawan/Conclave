// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";
import {Conclave} from "./Conclave.sol";

/// @title ConclaveFactory
/// @notice Deploys Conclave treasuries that all hold the same confidential token.
contract ConclaveFactory {
    IERC7984 public immutable token;

    address[] private _conclaves;
    mapping(address => address[]) private _bySigner;

    event Created(address indexed conclave, address indexed creator, string name, address[] signers, uint8 threshold);

    constructor(IERC7984 token_) {
        token = token_;
    }

    function create(address[] calldata signers, uint8 threshold, string calldata name) external returns (address) {
        Conclave c = new Conclave(token, signers, threshold, name);
        address addr = address(c);
        _conclaves.push(addr);
        for (uint256 i = 0; i < signers.length; i++) {
            _bySigner[signers[i]].push(addr);
        }
        emit Created(addr, msg.sender, name, signers, threshold);
        return addr;
    }

    function conclaveCount() external view returns (uint256) {
        return _conclaves.length;
    }

    function conclaves() external view returns (address[] memory) {
        return _conclaves;
    }

    function conclavesOf(address signer) external view returns (address[] memory) {
        return _bySigner[signer];
    }
}
