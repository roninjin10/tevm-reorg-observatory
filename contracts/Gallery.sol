// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// Local fixture. Prices are integer exhibition points. No money changes hands.
contract Gallery {
    struct Listing { uint96 price; address buyer; }
    address public immutable curator;
    mapping(uint256 => Listing) public listings;

    event Listed(uint256 indexed art, uint96 price);
    event Repriced(uint256 indexed art, uint96 previous, uint96 price);
    event Sold(uint256 indexed art, address indexed buyer, uint96 price);
    event Checked(uint256 indexed art, address buyer, uint96 price);

    constructor() { curator = msg.sender; }

    function list(uint256 art, uint96 price) external {
        require(msg.sender == curator, "curator only");
        require(price != 0 && listings[art].price == 0, "invalid listing");
        listings[art].price = price;
        emit Listed(art, price);
    }

    function reprice(uint256 art, uint96 price) external {
        Listing storage item = listings[art];
        require(msg.sender == curator, "curator only");
        require(price > 0 && item.price > 0 && item.buyer == address(0), "unavailable");
        emit Repriced(art, item.price, price);
        item.price = price;
    }

    function buy(uint256 art, uint96 expectedPrice) external {
        Listing storage item = listings[art];
        require(item.price > 0 && item.buyer == address(0), "unavailable");
        require(item.price == expectedPrice, "price changed");
        item.buyer = msg.sender;
        emit Sold(art, msg.sender, item.price);
    }

    function check(uint256 art) external {
        Listing memory item = listings[art];
        require(item.price > 0, "missing");
        emit Checked(art, item.buyer, item.price);
    }
}
